import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useFeedback } from '@/components/feedback';
import { Badge, Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { EndState, PlayButton, RecordControl, TermsStep } from '@/features/training/components';
import { QracSheet } from '@/features/training/QracSheet';
import { maxRecordingMs, requiresTypedResponse } from '@/features/training/training-rules';
import { submitTake } from '@/features/training/upload';
import { useHoldToRecord } from '@/features/training/useHoldToRecord';
import { useLeaveGuard } from '@/features/training/useLeaveGuard';
import { useTakeRecorder } from '@/features/training/useTakeRecorder';
import { api } from '@/lib/api';
import {
  errorMessage,
  isInsufficientBalance,
  isNoWordsAvailable,
  isQracRequired,
  qracChecklist,
  requiredCourses,
  type RequiredCourse,
} from '@/lib/errors';
import { openWeb } from '@/lib/links';
import { queryKeys, useDashboard } from '@/lib/queries';
import type {
  SubmitRecordingResult,
  WordTrainingAssignment,
  WordTrainingSession,
} from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

type Step = 'terms' | 'loading' | 'training' | 'unavailable' | 'courses' | 'balance';

export default function TrainScreen() {
  const t = useTheme();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const dashboard = useDashboard();

  const [step, setStep] = useState<Step>('terms');
  const [accepted, setAccepted] = useState(false);
  const [session, setSession] = useState<WordTrainingSession | null>(null);
  const [assignment, setAssignment] = useState<WordTrainingAssignment | null>(null);
  const [responseText, setResponseText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitRecordingResult | null>(null);
  const [loadingNext, setLoadingNext] = useState(false);
  const [courses, setCourses] = useState<RequiredCourse[]>([]);
  const [qrac, setQrac] = useState<{ checklist: string[]; error: string | null } | null>(null);
  const [signingQrac, setSigningQrac] = useState(false);

  const sessionRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const maxMs = maxRecordingMs(
    assignment?.promptText,
    dashboard.data?.recordingRoundTimeoutSeconds,
    dashboard.data?.recordingRoundMaxTimeoutSeconds,
  );
  const recorder = useTakeRecorder(maxMs);
  const hold = useHoldToRecord(recorder, () => {
    setError(null);
    takePlayer.pause();
    sourcePlayer.pause();
  });

  const sourcePlayer = useAudioPlayer(null);
  const sourceStatus = useAudioPlayerStatus(sourcePlayer);
  const takePlayer = useAudioPlayer(null);
  const takeStatus = useAudioPlayerStatus(takePlayer);

  useEffect(() => {
    if (assignment?.sourceAudioUrl) sourcePlayer.replace(assignment.sourceAudioUrl);
  }, [assignment?.sourceAudioUrl, sourcePlayer]);

  useEffect(() => {
    if (recorder.take?.uri) takePlayer.replace({ uri: recorder.take.uri });
  }, [recorder.take?.uri, takePlayer]);

  // Close the server-side session however this screen goes away (close
  // button, Android back, or a sign-out that tears the stack down).
  useEffect(() => {
    return () => {
      const id = sessionRef.current;
      if (id) void api.post(`/words/sessions/${id}/end`).catch(() => undefined);
    };
  }, []);

  const endSession = useCallback(() => {
    const id = sessionRef.current;
    sessionRef.current = null;
    setSession(null);
    if (id) void api.post(`/words/sessions/${id}/end`).catch(() => undefined);
  }, []);

  /** Shared branching for every error nextAssignment/startSession can raise. */
  const handleGateError = useCallback(
    (err: unknown, fallback: string): void => {
      if (isQracRequired(err)) {
        // Keep the session open -- signing resumes this exact request.
        setQrac({ checklist: qracChecklist(err), error: null });
        return;
      }
      if (isNoWordsAvailable(err)) {
        endSession();
        setStep('unavailable');
        return;
      }
      const list = requiredCourses(err);
      if (list) {
        endSession();
        setCourses(list);
        setStep('courses');
        return;
      }
      if (isInsufficientBalance(err)) {
        endSession();
        setStep('balance');
        return;
      }
      setError(errorMessage(err, fallback));
    },
    [endSession],
  );

  const loadNext = useCallback(
    async (sessionId: string) => {
      setError(null);
      setResult(null);
      setResponseText('');
      sourcePlayer.pause();
      takePlayer.pause();
      await recorder.reset();
      setLoadingNext(true);
      try {
        const next = await api.get<WordTrainingAssignment>(`/words/sessions/${sessionId}/next`);
        setAssignment(next);
        setStep('training');
      } catch (err) {
        handleGateError(err, 'Unable to load the next word.');
      } finally {
        setLoadingNext(false);
      }
    },
    [handleGateError, recorder, sourcePlayer, takePlayer],
  );

  async function begin() {
    if (!accepted) return;
    setError(null);
    setStep('loading');
    try {
      const created = await api.post<WordTrainingSession>('/words/sessions', {
        acceptedVoiceTerms: true,
      });
      sessionRef.current = created.sessionId;
      setSession(created);
      await loadNext(created.sessionId);
    } catch (err) {
      handleGateError(err, 'Unable to start a training session.');
      setStep((current) => (current === 'loading' ? 'terms' : current));
    }
  }

  async function signQrac() {
    const id = sessionRef.current;
    if (!id) return;
    setSigningQrac(true);
    try {
      await api.post(`/words/sessions/${id}/qrac`);
      setQrac(null);
      await loadNext(id);
    } catch (err) {
      setQrac((prev) => (prev ? { ...prev, error: errorMessage(err) } : prev));
    } finally {
      setSigningQrac(false);
    }
  }

  async function submit() {
    if (!assignment || !recorder.take) return;
    const needsText = requiresTypedResponse(assignment);
    if (needsText && !responseText.trim()) {
      setError(`Type it in ${assignment.responseLanguage} before submitting.`);
      return;
    }
    // A fast double-tap can fire twice before re-render; a second upload-url
    // call would overwrite the assignment's key and 403 the first submit.
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    takePlayer.pause();
    try {
      const saved = await submitTake({
        assignmentId: assignment.assignmentId,
        uri: recorder.take.uri,
        durationMs: recorder.take.durationMs,
        noiseRating: recorder.take.noiseRating,
        responseText: needsText ? responseText.trim() : undefined,
      });
      setResult(saved);
      feedback.success('Recording submitted', 'It will be scored shortly.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.recordingsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.report });
    } catch (err) {
      setError(errorMessage(err, 'Unable to submit the recording.'));
      feedback.error('Recording not submitted', err);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function close() {
    const unsaved = recorder.state === 'recorded' && !result;
    const leave = () => {
      endSession();
      router.back();
    };
    if (recorder.state === 'recording' || unsaved) {
      void feedback
        .confirm({
          title: 'Leave training?',
          message: 'Your current recording has not been submitted and will be discarded.',
          tone: 'danger',
          icon: 'exit',
          confirmLabel: 'Leave',
          cancelLabel: 'Stay',
        })
        .then((ok) => {
          if (ok) void recorder.reset().then(leave);
        });
      return;
    }
    leave();
  }

  useLeaveGuard(close);

  const canSkip =
    !!assignment && !loadingNext && !submitting && !result && recorder.state !== 'recording';

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: t.ink }]}>Word training</Text>
          <Text style={[styles.headerSub, { color: t.muted }]} numberOfLines={1}>
            {session ? `${session.dialectName} session` : 'Voice contribution session'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close training"
          onPress={close}
          hitSlop={12}
          style={[styles.iconButton, { borderColor: t.line, backgroundColor: t.surface }]}
        >
          <Ionicons name="close" size={22} color={t.ink} />
        </Pressable>
      </View>

      {step === 'terms' ? (
        <TermsStep
          accepted={accepted}
          onAccept={setAccepted}
          onStart={() => void begin()}
          error={error}
        />
      ) : null}

      {step === 'loading' ? <Body muted>Starting your session…</Body> : null}

      {step === 'training' && assignment ? (
        <View style={{ gap: space.lg }}>
          <Card style={{ alignItems: 'center' }}>
            <Badge
              tone="accent"
              label={
                assignment.direction === 'DIALECT_TO_ENGLISH'
                  ? `🔊 Listen in ${assignment.sourceLanguage}`
                  : `💬 Shown in ${assignment.sourceLanguage}`
              }
            />
            <Text style={[styles.prompt, { color: t.ink }]} selectable>
              {assignment.promptText ?? ''}
            </Text>
            {assignment.sourceAudioUrl ? (
              <PlayButton
                t={t}
                player={sourcePlayer}
                status={sourceStatus}
                label="dialect recording"
              />
            ) : null}
            {canSkip ? (
              <Button
                label="Skip"
                variant="ghost"
                onPress={() => session && void loadNext(session.sessionId)}
              />
            ) : null}
          </Card>

          {requiresTypedResponse(assignment) ? (
            <Field
              label={`1  Type it in ${assignment.responseLanguage}`}
              value={responseText}
              onChangeText={setResponseText}
              placeholder={`Type the ${assignment.responseLanguage} spelling`}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              editable={!submitting && !result}
            />
          ) : null}

          <View style={{ gap: space.xs }}>
            <Text style={[styles.stepLabel, { color: t.ink }]}>
              {requiresTypedResponse(assignment) ? '2  ' : ''}Say it in{' '}
              {assignment.direction === 'DIALECT_TO_ENGLISH'
                ? assignment.sourceLanguage
                : assignment.responseLanguage}
            </Text>
            {assignment.direction === 'DIALECT_TO_ENGLISH' && requiresTypedResponse(assignment) ? (
              <Body muted>
                Your own {assignment.sourceLanguage} pronunciation of this word — not the English
                you typed above.
              </Body>
            ) : null}
          </View>

          <RecordControl
            t={t}
            state={recorder.state}
            elapsedMs={recorder.elapsedMs}
            maxMs={maxMs}
            rating={
              recorder.state === 'recording'
                ? recorder.liveRating
                : (recorder.take?.noiseRating ?? 'QUIET')
            }
            disabled={submitting || !!result}
            hint={hold.hint}
            onPressIn={() => void hold.pressIn()}
            onPressOut={() => void hold.pressOut()}
            onToggle={() => void hold.toggle()}
          />

          {recorder.permissionDenied ? (
            <Card>
              <Body>Microphone access is off. Turn it on in Settings to record.</Body>
              <Button
                label="Open Settings"
                variant="secondary"
                onPress={() => void Linking.openSettings()}
              />
            </Card>
          ) : null}

          <ErrorBanner message={error} />

          {recorder.state === 'recorded' && !result ? (
            <View style={{ gap: space.sm }}>
              <PlayButton
                t={t}
                player={takePlayer}
                status={takeStatus}
                label="your recording"
                wide
              />
              <Button label="Submit recording" onPress={() => void submit()} loading={submitting} />
              <Button
                label="Record again"
                variant="secondary"
                disabled={submitting}
                onPress={() => void recorder.reset()}
              />
            </View>
          ) : null}

          {result ? (
            <Card style={{ alignItems: 'center' }}>
              <Text style={[styles.done, { color: t.success }]}>✓ Recording submitted</Text>
              {result.validationScore !== null ? (
                <Body muted>
                  Validation match: {result.validationScore === 1 ? 'Confirmed' : 'Needs review'}
                </Body>
              ) : (
                <Body muted>It will be scored after another trainer validates it.</Body>
              )}
              <Button
                label="Next word"
                style={{ alignSelf: 'stretch' }}
                loading={loadingNext}
                onPress={() => session && void loadNext(session.sessionId)}
              />
            </Card>
          ) : null}
        </View>
      ) : null}

      {step === 'training' && !assignment && loadingNext ? <Body muted>Loading…</Body> : null}

      {step === 'unavailable' ? (
        <EndState
          title="No words available right now"
          body="The word dictionary is temporarily empty for your dialect. Check back later — new words are added regularly."
          onClose={() => router.back()}
        />
      ) : null}

      {step === 'courses' ? (
        <EndState
          title="Finish your required courses"
          body="Complete these courses before you can continue training:"
          onClose={() => router.back()}
        >
          {courses.map((course) => (
            <Button
              key={course.id}
              label={course.title}
              variant="secondary"
              onPress={() =>
                void openWeb(course.slug ? `/dashboard/learn/${course.slug}` : '/learn')
              }
            />
          ))}
        </EndState>
      ) : null}

      {step === 'balance' ? (
        <EndState
          title="Top up to keep training"
          body="Your Dial balance is lower than the cost of a training task. Add Dial on the website, then come back."
          onClose={() => router.back()}
        >
          <Button
            label="Open wallet"
            variant="secondary"
            onPress={() => void openWeb('/dashboard?view=tokens')}
          />
        </EndState>
      ) : null}

      {qrac ? (
        <QracSheet
          visible
          checklist={qrac.checklist}
          signing={signingQrac}
          error={qrac.error}
          onSign={() => void signQrac()}
          onEndSession={() => {
            setQrac(null);
            endSession();
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  headerTitle: { fontSize: 20, fontWeight: '900' },
  headerSub: { fontSize: 13, fontWeight: '600' },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prompt: { fontSize: 36, fontWeight: '900', textAlign: 'center' },
  stepLabel: { fontSize: 15, fontWeight: '800' },
  done: { fontSize: 18, fontWeight: '900' },
});

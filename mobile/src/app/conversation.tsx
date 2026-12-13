import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useFeedback } from '@/components/feedback';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { EndState, PlayButton, RecordControl, TermsStep } from '@/features/training/components';
import { QracSheet } from '@/features/training/QracSheet';
import { submitConversationTake } from '@/features/training/upload';
import { useHoldToRecord } from '@/features/training/useHoldToRecord';
import { useLeaveGuard } from '@/features/training/useLeaveGuard';
import { useTakeRecorder } from '@/features/training/useTakeRecorder';
import { api } from '@/lib/api';
import {
  errorMessage,
  isInsufficientBalance,
  isNoDomainPrompts,
  isPoolExhausted,
  isQracRequired,
  qracChecklist,
  requiredCourses,
  type RequiredCourse,
} from '@/lib/errors';
import { openWeb } from '@/lib/links';
import { queryKeys } from '@/lib/queries';
import type { DomainConversationAssignment, WordTrainingSession } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

type Step = 'terms' | 'loading' | 'recording' | 'unavailable' | 'exhausted' | 'courses' | 'balance';

const DEFAULT_MIN_S = 15;
const DEFAULT_MAX_S = 60;

/**
 * Domain Conversation: a longer, natural answer to an everyday scenario
 * (market, clinic, school...), spoken in the trainer's dialect. Same
 * session, consent, QRAC and upload rules as word training
 * (frontend/components/trainer/DomainConversationDialog.tsx); the take
 * must last between the prompt's minimum and maximum duration.
 */
export default function ConversationScreen() {
  const t = useTheme();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>('terms');
  const [accepted, setAccepted] = useState(false);
  const [session, setSession] = useState<WordTrainingSession | null>(null);
  const [prompt, setPrompt] = useState<DomainConversationAssignment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadingNext, setLoadingNext] = useState(false);
  const [courses, setCourses] = useState<RequiredCourse[]>([]);
  const [qrac, setQrac] = useState<{ checklist: string[]; error: string | null } | null>(null);
  const [signingQrac, setSigningQrac] = useState(false);
  const sessionRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const minMs = (prompt?.minDurationSeconds ?? DEFAULT_MIN_S) * 1000;
  const maxMs = (prompt?.maxDurationSeconds ?? DEFAULT_MAX_S) * 1000;
  const recorder = useTakeRecorder(maxMs);
  const hold = useHoldToRecord(recorder, () => {
    setError(null);
    takePlayer.pause();
  });
  const takePlayer = useAudioPlayer(null);
  const takeStatus = useAudioPlayerStatus(takePlayer);

  useEffect(() => {
    if (recorder.take?.uri) takePlayer.replace({ uri: recorder.take.uri });
  }, [recorder.take?.uri, takePlayer]);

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

  const handleGateError = useCallback(
    (err: unknown, fallback: string) => {
      if (isQracRequired(err)) {
        setQrac({ checklist: qracChecklist(err), error: null });
        return;
      }
      if (isPoolExhausted(err)) {
        endSession();
        setStep('exhausted');
        return;
      }
      if (isNoDomainPrompts(err)) {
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
      setSaved(false);
      takePlayer.pause();
      await recorder.reset();
      setLoadingNext(true);
      try {
        const next = await api.get<DomainConversationAssignment>(
          `/domain-conversations/sessions/${sessionId}/next`,
        );
        setPrompt(next);
        setStep('recording');
      } catch (err) {
        handleGateError(err, 'Unable to load the next prompt.');
      } finally {
        setLoadingNext(false);
      }
    },
    [handleGateError, recorder, takePlayer],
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
    if (!prompt || !recorder.take || submittingRef.current) return;
    if (recorder.take.durationMs < minMs) {
      setError(`Speak for at least ${prompt.minDurationSeconds} seconds.`);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    takePlayer.pause();
    try {
      await submitConversationTake({
        assignmentId: prompt.assignmentId,
        uri: recorder.take.uri,
        durationMs: recorder.take.durationMs,
        noiseRating: recorder.take.noiseRating,
      });
      setSaved(true);
      feedback.success('Conversation submitted', 'It will be reviewed and scored.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      void queryClient.invalidateQueries({ queryKey: queryKeys.report });
    } catch (err) {
      setError(errorMessage(err, 'Unable to submit the recording.'));
      feedback.error('Conversation not submitted', err);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function close() {
    const leave = () => {
      endSession();
      router.back();
    };
    if (recorder.state === 'recording' || (recorder.state === 'recorded' && !saved)) {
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

  // Hold-to-record can't refuse a release, so a short take is kept but can't
  // be submitted; the trainer holds again.
  const holdingShort = recorder.state === 'recording' && recorder.elapsedMs < minMs;
  const takeTooShort = recorder.state === 'recorded' && (recorder.take?.durationMs ?? 0) < minMs;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: t.ink }]}>Domain conversation</Text>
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

      {step === 'loading' ? <Body muted>Preparing your session…</Body> : null}

      {step === 'recording' && prompt ? (
        <View style={{ gap: space.lg }}>
          <Card style={{ alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              <Badge tone="accent" label={prompt.domain} />
              <Badge label={`English → ${prompt.dialectName}`} />
            </View>
            <Text style={[styles.prompt, { color: t.ink }]} selectable>
              {prompt.promptText}
            </Text>
            <Body muted>
              Record in {prompt.dialectName} — {prompt.minDurationSeconds}–
              {prompt.maxDurationSeconds}s
            </Body>
          </Card>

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
            disabled={submitting || saved}
            hint={hold.hint}
            onPressIn={() => void hold.pressIn()}
            onPressOut={() => void hold.pressOut()}
            onToggle={() => void hold.toggle()}
          />
          {holdingShort ? (
            <Body muted style={{ textAlign: 'center' }}>
              Keep holding and talking — you can let go after {prompt.minDurationSeconds} seconds.
            </Body>
          ) : null}
          {takeTooShort ? (
            <Body style={{ textAlign: 'center', color: t.warning, fontWeight: '700' }}>
              That was too short. Hold the microphone for at least {prompt.minDurationSeconds}{' '}
              seconds.
            </Body>
          ) : null}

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

          {recorder.state === 'recorded' && !saved ? (
            <View style={{ gap: space.sm }}>
              <PlayButton
                t={t}
                player={takePlayer}
                status={takeStatus}
                label="your recording"
                wide
              />
              <Button
                label="Submit recording"
                onPress={() => void submit()}
                loading={submitting}
                disabled={takeTooShort}
              />
              <Button
                label="Record again"
                variant="secondary"
                disabled={submitting}
                onPress={() => void recorder.reset()}
              />
            </View>
          ) : null}

          {saved ? (
            <Card style={{ alignItems: 'center' }}>
              <Text style={[styles.done, { color: t.success }]}>✓ Conversation submitted</Text>
              <Body muted>It will be scored on audio quality shortly.</Body>
              <Button
                label="Next prompt"
                style={{ alignSelf: 'stretch' }}
                loading={loadingNext}
                onPress={() => session && void loadNext(session.sessionId)}
              />
            </Card>
          ) : null}
        </View>
      ) : null}

      {step === 'unavailable' ? (
        <EndState
          title="No prompts available right now"
          body="The domain conversation task is temporarily unavailable. Check back later."
          onClose={() => router.back()}
        />
      ) : null}

      {step === 'exhausted' ? (
        <EndState
          title="You've completed all available conversations"
          body="You've gone through this prompt pool the maximum number of times. Check back once new conversation scenarios are added."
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
  prompt: { fontSize: 22, fontWeight: '900', textAlign: 'center', lineHeight: 30 },
  done: { fontSize: 18, fontWeight: '900' },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useFeedback } from '@/components/feedback';
import { Body, Button, Card, Checkbox, ErrorBanner, Field, Screen } from '@/components/ui';
import { EndState, PlayButton, TermsStep } from '@/features/training/components';
import { QracSheet } from '@/features/training/QracSheet';
import { useLeaveGuard } from '@/features/training/useLeaveGuard';
import { api } from '@/lib/api';
import { errorMessage, isNoValidationItems, isQracRequired, qracChecklist } from '@/lib/errors';
import { formatDl } from '@/lib/format';
import { queryKeys, usePublicSettings } from '@/lib/queries';
import type {
  ValidationFlag,
  ValidationItem,
  ValidationResult,
  WordTrainingSession,
} from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

type Step = 'terms' | 'loading' | 'validating' | 'unavailable';

const FLAG_OPTIONS: { value: ValidationFlag; label: string }[] = [
  { value: 'WRONG_DIALECT', label: 'Wrong dialect / recorded in another dialect' },
  { value: 'NO_AUDIO', label: 'No audio / silent or unusable' },
  { value: 'UNCLEAR_NOISY', label: 'Unclear / too noisy to judge' },
  { value: 'MULTIPLE_SPEAKERS', label: 'Multiple speakers / background voices' },
  { value: 'TOO_FAST', label: 'Spoken too fast' },
  { value: 'TOO_SLOW', label: 'Spoken too slow' },
];

const NONE = '__none__';

/**
 * Dialect Validation: listen to another trainer's recording and pick the
 * word they said (or "None of the above"), optionally type what you heard
 * and flag problems. Same rules as the web DialectValidationDialog; the
 * presentment token from the item is echoed back so the api can time the
 * listen and pay the flat reward.
 */
export default function ValidateScreen() {
  const t = useTheme();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const settings = usePublicSettings();
  const [step, setStep] = useState<Step>('terms');
  const [accepted, setAccepted] = useState(false);
  const [session, setSession] = useState<WordTrainingSession | null>(null);
  const [item, setItem] = useState<ValidationItem | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [flags, setFlags] = useState<ValidationFlag[]>([]);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [qrac, setQrac] = useState<{ checklist: string[]; error: string | null } | null>(null);
  const [signingQrac, setSigningQrac] = useState(false);
  const sessionRef = useRef<string | null>(null);

  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    if (item?.audioUrl) player.replace({ uri: item.audioUrl });
  }, [item?.audioUrl, player]);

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

  const loadNext = useCallback(
    async (sessionId: string) => {
      setError(null);
      setResult(null);
      setSelected(null);
      setTranscript('');
      setFlags([]);
      player.pause();
      setBusy(true);
      try {
        const next = await api.get<ValidationItem>(`/word-validation/sessions/${sessionId}/next`);
        setItem(next);
        setStep('validating');
      } catch (err) {
        if (isQracRequired(err)) {
          setQrac({ checklist: qracChecklist(err), error: null });
        } else if (isNoValidationItems(err)) {
          endSession();
          setStep('unavailable');
        } else {
          setError(errorMessage(err, 'Unable to load the next recording.'));
        }
      } finally {
        setBusy(false);
      }
    },
    [endSession, player],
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
      if (isQracRequired(err)) setQrac({ checklist: qracChecklist(err), error: null });
      else setError(errorMessage(err, 'Unable to start a session.'));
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
    if (!item) return;
    setError(null);
    setBusy(true);
    player.pause();
    const none = selected === NONE;
    const sent = none ? Array.from(new Set<ValidationFlag>([...flags, 'NO_WORD_MATCH'])) : flags;
    try {
      const saved = await api.post<ValidationResult>('/word-validation/submit', {
        recordingId: item.recordingId,
        presentmentToken: item.presentmentToken,
        ...(selected && !none ? { selectedWordId: selected } : {}),
        ...(transcript.trim() ? { transcript: transcript.trim().slice(0, 500) } : {}),
        ...(sent.length ? { flags: sent } : {}),
      });
      setResult(saved);
      feedback.success('Validation submitted');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.activity });
    } catch (err) {
      setError(errorMessage(err, 'Unable to submit this validation.'));
      feedback.error('Validation not submitted', err);
    } finally {
      setBusy(false);
    }
  }

  const toggleFlag = (flag: ValidationFlag) =>
    setFlags((prev) => (prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]));

  const minSeconds = settings.data?.dialectValidationMinSeconds ?? 0;
  const reward = settings.data?.dialectValidationPayoutTokens;
  const canSubmit = !!selected || flags.length > 0;

  /** Close button and Android back: ask first if an answer is half done. */
  function close() {
    const leave = () => {
      endSession();
      router.back();
    };
    const halfDone = !!item && !result && (!!selected || !!transcript.trim() || flags.length > 0);
    if (!halfDone) {
      leave();
      return;
    }
    void feedback
      .confirm({
        title: 'Leave validation?',
        message: 'Your answer for this recording has not been submitted.',
        tone: 'danger',
        icon: 'exit',
        confirmLabel: 'Leave',
        cancelLabel: 'Stay',
      })
      .then((ok) => {
        if (ok) leave();
      });
  }

  useLeaveGuard(close);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: t.ink }]}>Dialect validation</Text>
          <Text style={[styles.headerSub, { color: t.muted }]} numberOfLines={1}>
            {session ? `${session.dialectName} session` : 'Check other trainers’ recordings'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close validation"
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

      {step === 'validating' && item ? (
        <View style={{ gap: space.lg }}>
          <Card style={{ alignItems: 'center' }}>
            <Body muted style={{ textAlign: 'center' }}>
              Listen, then pick the word you heard (or tick a flag below)
            </Body>
            <PlayButton t={t} player={player} status={status} label="recording" />
            {minSeconds > 0 && reward && Number(reward) > 0 ? (
              <Body muted style={{ textAlign: 'center' }}>
                Take at least {minSeconds} seconds to earn {formatDl(reward)}.
              </Body>
            ) : null}
          </Card>

          {!result ? (
            <>
              <View style={{ gap: space.sm }}>
                {[...item.wordOptions, { id: NONE, text: 'None of the above' }].map((option) => {
                  const isSelected = selected === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setSelected(option.id)}
                      style={[
                        styles.option,
                        {
                          backgroundColor: isSelected ? t.accentSoft : t.surface,
                          borderColor: isSelected ? t.accent : t.line,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: option.id === NONE ? t.muted : t.ink,
                          fontSize: 17,
                          fontWeight: '800',
                        }}
                      >
                        {option.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Field
                label="What you heard (optional)"
                value={transcript}
                onChangeText={setTranscript}
                placeholder="What you heard, if different from the options above"
                maxLength={500}
                autoCorrect={false}
              />

              <View style={{ gap: space.sm }}>
                <Text style={{ color: t.ink, fontWeight: '800' }}>
                  Anything wrong with this recording?
                </Text>
                {FLAG_OPTIONS.map((flag) => (
                  <Checkbox
                    key={flag.value}
                    checked={flags.includes(flag.value)}
                    onChange={() => toggleFlag(flag.value)}
                    label={flag.label}
                  />
                ))}
              </View>

              <ErrorBanner message={error} />
              <Button
                label="Submit validation"
                disabled={!canSubmit}
                loading={busy}
                onPress={() => void submit()}
              />
              <Button
                label="Skip"
                variant="ghost"
                disabled={busy}
                onPress={() => session && void loadNext(session.sessionId)}
              />
            </>
          ) : (
            <Card style={{ alignItems: 'center' }}>
              <Text style={{ color: t.success, fontSize: 18, fontWeight: '900' }}>
                ✓ Validation submitted
              </Text>
              {result.rewarded && result.rewardAmount ? (
                <Body muted>+{formatDl(result.rewardAmount)} credited to your wallet</Body>
              ) : (
                <Body muted>Thanks — your check helps keep the dataset clean.</Body>
              )}
              <Button
                label="Next recording"
                style={{ alignSelf: 'stretch' }}
                loading={busy}
                onPress={() => session && void loadNext(session.sessionId)}
              />
            </Card>
          )}
        </View>
      ) : null}

      {step === 'validating' && !item ? <ErrorBanner message={error} /> : null}

      {step === 'unavailable' ? (
        <EndState
          title="Nothing to validate right now"
          body="There are no recordings waiting for validation in your dialect. Check back later."
          onClose={() => router.back()}
        />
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
  option: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
});

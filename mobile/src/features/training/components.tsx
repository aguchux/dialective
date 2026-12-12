import Ionicons from '@expo/vector-icons/Ionicons';
import type { AudioPlayer, AudioStatus } from 'expo-audio';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Checkbox, ErrorBanner } from '../../components/ui';
import { formatDuration } from '../../lib/format';
import { openWeb } from '../../lib/links';
import type { NoiseRating } from '../../lib/types';
import { space, useTheme, type Palette } from '../../theme';
import { noiseLabel } from './training-rules';

// Pieces shared by every recording task (words, domain conversations):
// the consent step, the big record button, playback, and end states.

export function TermsStep({
  accepted,
  onAccept,
  onStart,
  error,
}: {
  accepted: boolean;
  onAccept: (v: boolean) => void;
  onStart: () => void;
  error: string | null;
}) {
  const t = useTheme();
  // Same agreement text as the web dialog's terms step; accepting it is what
  // POST /words/sessions records (acceptedVoiceTerms + termsVersion).
  return (
    <Card>
      <Text style={{ color: t.accent, fontWeight: '800' }}>Voice data agreement</Text>
      <Text style={[styles.termsTitle, { color: t.ink }]}>Consent to AI training use</Text>
      <Body muted>
        You confirm that the recordings are your voice and that you are at least 18 years old.
      </Body>
      <Body muted>
        You grant Dialect Library permission to store, process, analyze, license, and use your
        recordings, typed translations, and derived data to develop, evaluate, and improve speech
        and artificial intelligence systems.
      </Body>
      <Body muted>
        This permission is worldwide, perpetual, and may include sharing de-identified training data
        with approved research or commercial partners. Your account identity will not be included in
        licensed audio datasets.
      </Body>
      <Checkbox
        checked={accepted}
        onChange={onAccept}
        label={
          <Text style={{ color: t.ink, fontSize: 15, lineHeight: 22, fontWeight: '700' }}>
            I have read and agree to the voice data agreement and the{' '}
            <Text
              style={{ color: t.accent, textDecorationLine: 'underline' }}
              onPress={() => void openWeb('/terms')}
            >
              Terms of Use
            </Text>
            .
          </Text>
        }
      />
      <ErrorBanner message={error} />
      <Button label="Start training" disabled={!accepted} onPress={onStart} />
    </Card>
  );
}

export function RecordControl({
  t,
  state,
  elapsedMs,
  maxMs,
  rating,
  disabled,
  onPress,
}: {
  t: Palette;
  state: 'idle' | 'recording' | 'recorded';
  elapsedMs: number;
  maxMs: number;
  rating: NoiseRating;
  disabled: boolean;
  onPress: () => void;
}) {
  const ringColor = rating === 'NOISY' ? t.danger : rating === 'FAIR' ? t.warning : t.success;
  const recording = state === 'recording';
  const progress = Math.min(1, elapsedMs / maxMs);
  return (
    <View style={styles.recordWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          recording ? 'Stop recording' : state === 'recorded' ? 'Record again' : 'Start recording'
        }
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.recordButton,
          {
            backgroundColor: recording ? t.danger : t.accent,
            borderColor: state === 'idle' ? t.accentSoft : ringColor,
            opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          },
        ]}
      >
        <Ionicons name={recording ? 'stop' : 'mic'} size={56} color={t.onAccent} />
      </Pressable>
      <View style={[styles.progressTrack, { backgroundColor: t.surfaceMuted }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress * 100}%`, backgroundColor: recording ? ringColor : t.accent },
          ]}
        />
      </View>
      <Text style={[styles.timer, { color: t.ink }]}>
        {formatDuration(elapsedMs)} / {formatDuration(maxMs)}
      </Text>
      {state !== 'idle' ? (
        <Text style={{ color: ringColor, fontWeight: '800' }}>{noiseLabel(rating)}</Text>
      ) : (
        <Text style={{ color: t.muted }}>Tap the microphone and speak</Text>
      )}
    </View>
  );
}

export function PlayButton({
  t,
  player,
  status,
  label,
  wide,
}: {
  t: Palette;
  player: AudioPlayer;
  status: AudioStatus;
  label: string;
  wide?: boolean;
}) {
  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) {
      void player.seekTo(0);
    }
    player.play();
  };
  if (wide) {
    return (
      <Button
        label={status.playing ? 'Pause' : 'Play your recording'}
        variant="secondary"
        onPress={toggle}
        icon={<Ionicons name={status.playing ? 'pause' : 'play'} size={18} color={t.ink} />}
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${status.playing ? 'Pause' : 'Play'} ${label}`}
      onPress={toggle}
      style={[styles.playCircle, { backgroundColor: t.accent }]}
    >
      <Ionicons name={status.playing ? 'pause' : 'play'} size={24} color={t.onAccent} />
    </Pressable>
  );
}

export function EndState({
  title,
  body,
  children,
  onClose,
}: {
  title: string;
  body: string;
  children?: ReactNode;
  onClose: () => void;
}) {
  const t = useTheme();
  return (
    <Card>
      <Text style={[styles.termsTitle, { color: t.ink }]}>{title}</Text>
      <Body muted>{body}</Body>
      {children}
      <Button label="Close" variant="ghost" onPress={onClose} />
    </Card>
  );
}

const styles = StyleSheet.create({
  termsTitle: { fontSize: 22, fontWeight: '900' },
  recordWrap: { alignItems: 'center', gap: space.md },
  recordButton: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: { width: '80%', height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  timer: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

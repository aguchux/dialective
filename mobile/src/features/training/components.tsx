import Ionicons from '@expo/vector-icons/Ionicons';
import type { AudioPlayer, AudioStatus } from 'expo-audio';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Body, Button, Card, Checkbox, ErrorBanner } from '../../components/ui';
import { formatDuration } from '../../lib/format';
import { openWeb } from '../../lib/links';
import type { NoiseRating } from '../../lib/types';
import { space, useTheme, type Palette } from '../../theme';
import { noiseLabel } from './training-rules';
import type { MicAccess, MicRequest } from './useTakeRecorder';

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

const RING_SIZE = 184;
const RING_STROKE = 8;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Press-and-hold record button (see useHoldToRecord). While held, a ring
 * around it fills counter-clockwise from 12 o'clock towards the take's time
 * budget, coloured by the live noise rating. The ring is driven by its own
 * timing animation rather than the recorder's 100 ms status ticks, so it
 * moves smoothly; it restarts from the current elapsed time on each take.
 */
export function RecordControl({
  t,
  state,
  elapsedMs,
  maxMs,
  rating,
  disabled,
  hint,
  idleHint = 'Hold the microphone and speak. Let go when you finish.',
  onPressIn,
  onPressOut,
  onToggle,
}: {
  t: Palette;
  state: 'idle' | 'recording' | 'recorded';
  elapsedMs: number;
  maxMs: number;
  rating: NoiseRating;
  disabled: boolean;
  /** One-off guidance, e.g. after a press that was too short. */
  hint?: string | null;
  idleHint?: string;
  onPressIn: () => void;
  onPressOut: () => void;
  /** Screen-reader activation: start, then stop. */
  onToggle: () => void;
}) {
  const ringColor = rating === 'NOISY' ? t.danger : rating === 'FAIR' ? t.warning : t.success;
  const recording = state === 'recording';
  const [progress] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));
  const [dashOffset] = useState(() =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [RING_LENGTH, 0] }),
  );
  // Latest elapsed time for the ring effect below, which only re-runs when a
  // take starts or ends. Declared first so it updates before that effect.
  const elapsedRef = useRef(elapsedMs);
  useEffect(() => {
    elapsedRef.current = elapsedMs;
  }, [elapsedMs]);

  useEffect(() => {
    if (!recording) {
      progress.stopAnimation();
      progress.setValue(state === 'recorded' ? Math.min(1, elapsedRef.current / maxMs) : 0);
      return;
    }
    const from = Math.min(1, elapsedRef.current / maxMs);
    progress.setValue(from);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: Math.max(0, maxMs * (1 - from)),
      easing: Easing.linear,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [recording, state, maxMs, progress]);

  useEffect(() => {
    Animated.spring(scale, {
      toValue: recording ? 1.12 : 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  }, [recording, scale]);

  let caption: ReactNode;
  if (hint) caption = <Text style={{ color: t.warning, fontWeight: '800' }}>{hint}</Text>;
  else if (recording)
    caption = (
      <Text style={{ color: ringColor, fontWeight: '800' }}>
        {noiseLabel(rating)} · let go to finish
      </Text>
    );
  else if (state === 'recorded')
    caption = (
      <Text style={{ color: ringColor, fontWeight: '800' }}>
        {noiseLabel(rating)} · hold to record again
      </Text>
    );
  else caption = <Text style={{ color: t.muted, textAlign: 'center' }}>{idleHint}</Text>;

  return (
    <View style={styles.recordWrap}>
      <View style={styles.ringBox}>
        {/* Mirrored horizontally so the arc grows counter-clockwise. */}
        <Svg
          width={RING_SIZE}
          height={RING_SIZE}
          style={[StyleSheet.absoluteFill, { transform: [{ scaleX: -1 }] }]}
        >
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={t.surfaceMuted}
            strokeWidth={RING_STROKE}
            fill="none"
          />
          <AnimatedCircle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={recording ? ringColor : t.accent}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
          />
        </Svg>
        <Animated.View style={{ transform: [{ scale }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recording ? 'Stop recording' : 'Record'}
            accessibilityHint="Press and hold to record, release to finish"
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'activate') onToggle();
            }}
            disabled={disabled}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            // Keep the press alive if the finger drifts or the screen tries
            // to scroll: only lifting the finger ends the take.
            cancelable={false}
            pressRetentionOffset={RING_SIZE * 4}
            style={[
              styles.recordButton,
              {
                backgroundColor: recording ? t.danger : t.accent,
                opacity: disabled ? 0.5 : 1,
              },
            ]}
          >
            <Ionicons name="mic" size={56} color={t.onAccent} />
          </Pressable>
        </Animated.View>
      </View>
      <Text style={[styles.timer, { color: t.ink }]}>
        {formatDuration(elapsedMs)} / {formatDuration(maxMs)}
      </Text>
      {caption}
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
  ringBox: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordButton: {
    width: 148,
    height: 148,
    borderRadius: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timer: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/**
 * Shown while the microphone is off. `denied` asks again in-app (the OS
 * prompt); `blocked` can only be fixed in Settings, because the OS will no
 * longer show its prompt.
 */
export function MicAccessCard({
  mic,
  onAllow,
}: {
  mic: MicAccess;
  onAllow: () => Promise<MicRequest>;
}) {
  if (mic !== 'denied' && mic !== 'blocked') return null;
  const blocked = mic === 'blocked';
  return (
    <Card>
      <Body>
        {blocked
          ? 'Microphone access is off for Dialect Library. Open Settings, tap Permissions, then allow Microphone.'
          : 'Recording needs your microphone. Allow access to start.'}
      </Body>
      <Button
        label={blocked ? 'Open Settings' : 'Allow microphone'}
        variant="secondary"
        onPress={() => void (blocked ? Linking.openSettings() : onAllow())}
      />
    </Card>
  );
}

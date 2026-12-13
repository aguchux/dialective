import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import { Linking } from 'react-native';

import type { useTakeRecorder } from './useTakeRecorder';
import { useFeedback } from '../../components/feedback';

/** A press shorter than this is a tap, not a take: it is discarded with a hint. */
const MIN_HOLD_MS = 400;

type Recorder = ReturnType<typeof useTakeRecorder>;

/**
 * Press-and-hold recording, the way WhatsApp voice notes work: pressing the
 * button starts a take, releasing it ends the take. Starting is async (the
 * permission prompt, preparing the recorder), so a release that lands before
 * recording has begun is remembered and the half-started take is discarded.
 * The recorder's own `maxMs` ceiling still stops a take that is held too
 * long; the later release is then a no-op.
 *
 * Without microphone access a press buzzes and asks for it on the spot
 * (the OS prompt), so the trainer can allow it without leaving the task.
 * Only when the OS will no longer prompt does it offer Settings, in a
 * pull-up sheet.
 */
export function useHoldToRecord(recorder: Recorder, onBeforeStart?: () => void) {
  const holding = useRef(false);
  const starting = useRef(false);
  const startedAt = useRef(0);
  const [hint, setHint] = useState<string | null>(null);
  const feedback = useFeedback();
  const { start, stop, reset, isRecording, mic, ensureMic } = recorder;

  /** True when recording can start now; otherwise handles the asking. */
  const micReady = useCallback(async () => {
    if (mic === 'granted') return true;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const outcome = await ensureMic();
    if (outcome === 'ready') return true;
    if (outcome === 'just-granted') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setHint('Microphone is on. Hold the button and speak.');
    } else if (outcome === 'denied') {
      setHint('Recording needs the microphone. Hold the button again to allow it.');
    } else {
      setHint('Microphone access is off for Dialect Library.');
      const open = await feedback.confirm({
        title: 'Turn on the microphone',
        message:
          'Your phone no longer shows the permission prompt for Dialect Library. Open Settings, tap Permissions, then allow Microphone.',
        icon: 'mic',
        confirmLabel: 'Open Settings',
        cancelLabel: 'Not now',
      });
      if (open) void Linking.openSettings();
    }
    return false;
  }, [ensureMic, feedback, mic]);

  const pressIn = useCallback(async () => {
    if (holding.current || starting.current) return;
    // Held from here on: a release during the access check or the start
    // below clears `holding`, and is seen after each await.
    holding.current = true;
    starting.current = true;
    let ready = false;
    try {
      ready = await micReady();
    } finally {
      if (!ready) starting.current = false;
    }
    if (!ready) {
      holding.current = false;
      return;
    }
    if (!holding.current) {
      starting.current = false;
      return;
    }
    setHint(null);
    onBeforeStart?.();
    let started = false;
    try {
      started = await start();
    } finally {
      starting.current = false;
    }
    if (!started) {
      holding.current = false;
      return;
    }
    if (!holding.current) {
      // Released while the recorder was still starting (or while the
      // permission prompt had the screen): nothing usable was captured.
      await reset();
      setHint('Hold the microphone down while you speak.');
      return;
    }
    startedAt.current = Date.now();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [micReady, onBeforeStart, reset, start]);

  const pressOut = useCallback(async () => {
    if (!holding.current) return;
    holding.current = false;
    // Still starting: pressIn sees `holding` is false and discards the take.
    if (starting.current) return;
    // Already stopped by the time budget.
    if (!isRecording()) return;
    if (Date.now() - startedAt.current < MIN_HOLD_MS) {
      await reset();
      setHint('Hold the microphone down while you speak, then let go.');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await stop();
  }, [isRecording, reset, stop]);

  /** Screen-reader fallback: a double-tap starts, the next one stops. */
  const toggle = useCallback(async () => {
    if (holding.current) await pressOut();
    else await pressIn();
  }, [pressIn, pressOut]);

  return { pressIn, pressOut, toggle, hint };
}

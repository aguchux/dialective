import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';

import type { useTakeRecorder } from './useTakeRecorder';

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
 */
export function useHoldToRecord(recorder: Recorder, onBeforeStart?: () => void) {
  const holding = useRef(false);
  const starting = useRef(false);
  const startedAt = useRef(0);
  const [hint, setHint] = useState<string | null>(null);
  const { start, stop, reset, isRecording } = recorder;

  const pressIn = useCallback(async () => {
    if (holding.current || starting.current) return;
    holding.current = true;
    starting.current = true;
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
  }, [onBeforeStart, reset, start]);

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

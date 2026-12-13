import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { NoiseAccumulator, classifyNoise, dbfsToLinear } from './training-rules';
import type { NoiseRating } from '../../lib/types';

// Speech, not music: mono AAC at 96 kbps keeps uploads small on mobile data
// while staying well above what ASR/quality-gate need. Still .m4a (audio/mp4),
// which the api's upload allowlist accepts.
const VOICE_PRESET: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 96_000,
  isMeteringEnabled: true,
};

export type TakeState = 'idle' | 'recording' | 'recorded';

export interface Take {
  uri: string;
  durationMs: number;
  noiseRating: NoiseRating;
}

/**
 * One committed take at a time. Enforces the assignment's time budget by
 * stopping automatically at `maxMs`, and classifies noise from the live
 * metering samples the same way the web dialog does from its analyser.
 */
export function useTakeRecorder(maxMs: number) {
  const recorder = useAudioRecorder(VOICE_PRESET);
  const status = useAudioRecorderState(recorder, 100);
  const [state, setState] = useState<TakeState>('idle');
  const [take, setTake] = useState<Take | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const noise = useRef(new NoiseAccumulator());
  const stopping = useRef(false);

  const elapsedMs = state === 'recording' ? status.durationMillis : (take?.durationMs ?? 0);
  const liveLevel = state === 'recording' ? dbfsToLinear(status.metering) : 0;
  const liveRating: NoiseRating = classifyNoise(liveLevel);

  useEffect(() => {
    if (state === 'recording') noise.current.add(status.metering);
  }, [state, status.metering, status.durationMillis]);

  const stop = useCallback(async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      const durationMs = Math.max(1, Math.round(recorder.getStatus().durationMillis));
      await recorder.stop();
      // Leave record mode so playback uses the loudspeaker on iOS.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (uri) {
        setTake({ uri, durationMs, noiseRating: noise.current.rating });
        setState('recorded');
      } else {
        setState('idle');
      }
    } finally {
      stopping.current = false;
    }
  }, [recorder]);

  // Hard stop at the time budget -- same ceiling the api enforces.
  useEffect(() => {
    if (state === 'recording' && status.durationMillis >= maxMs) void stop();
  }, [state, status.durationMillis, maxMs, stop]);

  const start = useCallback(async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setPermissionDenied(true);
      return false;
    }
    setPermissionDenied(false);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    noise.current.reset();
    setTake(null);
    await recorder.prepareToRecordAsync();
    recorder.record();
    setState('recording');
    return true;
  }, [recorder]);

  const reset = useCallback(async () => {
    if (recorder.isRecording) await recorder.stop();
    noise.current.reset();
    setTake(null);
    setState('idle');
  }, [recorder]);

  // Read straight from the native recorder so a press handler never acts on
  // a stale render's `state`.
  const isRecording = useCallback(() => recorder.isRecording, [recorder]);

  return {
    state,
    take,
    elapsedMs,
    liveRating,
    liveLevel,
    permissionDenied,
    start,
    stop,
    reset,
    isRecording,
  };
}

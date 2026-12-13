import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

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

/**
 * Microphone access as last read from the OS. `denied` can still be asked
 * again in-app; `blocked` means the OS will no longer show its prompt
 * (refused with "Don't ask again", or twice on Android), so only Settings
 * can turn it back on.
 */
export type MicAccess = 'unknown' | 'granted' | 'denied' | 'blocked';

/** Outcome of asking for the microphone from a record press. */
export type MicRequest = 'ready' | 'just-granted' | 'denied' | 'blocked';

function toAccess(p: { granted: boolean; canAskAgain: boolean }): MicAccess {
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'denied' : 'blocked';
}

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
  const [mic, setMic] = useState<MicAccess>('unknown');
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

  // Ask on arrival when the OS has never been asked, so the first press can
  // record; re-read on return to the foreground (e.g. back from Settings).
  useEffect(() => {
    let alive = true;
    const refresh = async (askIfNew: boolean) => {
      let p = await getRecordingPermissionsAsync();
      if (askIfNew && !p.granted && p.canAskAgain && p.status === 'undetermined') {
        p = await requestRecordingPermissionsAsync();
      }
      if (alive) setMic(toAccess(p));
    };
    void refresh(true);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh(false);
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  /**
   * Makes sure the microphone can be used, showing the OS prompt when it is
   * still allowed to. `just-granted` means the prompt was on screen, so the
   * press that triggered it is over and should not start a take.
   */
  const ensureMic = useCallback(async (): Promise<MicRequest> => {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) {
      setMic('granted');
      return 'ready';
    }
    if (!current.canAskAgain) {
      setMic('blocked');
      return 'blocked';
    }
    const asked = await requestRecordingPermissionsAsync();
    const access = toAccess(asked);
    setMic(access);
    if (access === 'granted') return 'just-granted';
    return access === 'blocked' ? 'blocked' : 'denied';
  }, []);

  const start = useCallback(async () => {
    const permission = await getRecordingPermissionsAsync();
    if (!permission.granted) {
      setMic(toAccess(permission));
      return false;
    }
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
    mic,
    ensureMic,
    start,
    stop,
    reset,
    isRecording,
  };
}

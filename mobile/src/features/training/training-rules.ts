import type { NoiseRating, WordTrainingAssignment } from '../../lib/types';

// Kept in step with frontend/components/trainer/WordTrainingDialog.tsx so a
// trainer gets the same time budget and noise feedback on web and mobile.
export const DEFAULT_SECONDS_PER_WORD = 5;
export const DEFAULT_MAX_RECORDING_SECONDS = 180;

export function countPromptWords(promptText: string | null | undefined): number {
  if (!promptText) return 1;
  return Math.max(1, promptText.trim().split(/\s+/).filter(Boolean).length);
}

function positive(value: number | null | undefined, fallback: number) {
  return value && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Per-word seconds x word count, clamped to the admin's absolute ceiling. */
export function maxRecordingMs(
  promptText: string | null | undefined,
  perWordSeconds?: number | null,
  maxTotalSeconds?: number | null,
): number {
  const perWord = positive(perWordSeconds, DEFAULT_SECONDS_PER_WORD);
  const ceiling = positive(maxTotalSeconds, DEFAULT_MAX_RECORDING_SECONDS);
  return Math.min(perWord * countPromptWords(promptText), ceiling) * 1000;
}

/**
 * Word-sourced assignments (either direction) need a typed response;
 * sentence-sourced ones (wordId null, again either direction) are recorded
 * only. Mirrors the web dialog's `isSentenceSourced = !assignment.wordId`.
 */
export function requiresTypedResponse(assignment: WordTrainingAssignment): boolean {
  return !!assignment.wordId;
}

/**
 * expo-audio reports `metering` in dBFS (-160..0) on both platforms (iOS
 * AVAudioRecorder.averagePower, Android 20*log10(maxAmplitude/32767)).
 * Converting back to linear amplitude lets us reuse the web dialog's RMS
 * thresholds directly.
 */
export function dbfsToLinear(dbfs: number | null | undefined): number {
  if (dbfs === null || dbfs === undefined || !Number.isFinite(dbfs)) return 0;
  return Math.min(1, Math.max(0, 10 ** (dbfs / 20)));
}

/** During a committed take -- same thresholds as the web classifyNoise. */
export function classifyNoise(level: number): NoiseRating {
  if (level >= 0.22) return 'NOISY';
  if (level >= 0.09) return 'FAIR';
  return 'QUIET';
}

/** Running mean of linear levels sampled over one take. */
export class NoiseAccumulator {
  private total = 0;
  private samples = 0;

  add(dbfs: number | null | undefined) {
    if (dbfs === null || dbfs === undefined) return;
    this.total += dbfsToLinear(dbfs);
    this.samples += 1;
  }

  reset() {
    this.total = 0;
    this.samples = 0;
  }

  get rating(): NoiseRating {
    return this.samples === 0 ? 'QUIET' : classifyNoise(this.total / this.samples);
  }
}

export function noiseLabel(rating: NoiseRating): string {
  if (rating === 'NOISY') return 'Noisy';
  if (rating === 'FAIR') return 'Less noisy';
  return 'Quiet';
}

/** Content type for the presigned PUT, derived from the recorded file's extension. */
export function contentTypeForUri(uri: string): 'audio/mp4' | 'audio/wav' | 'audio/webm' {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'webm') return 'audio/webm';
  return 'audio/mp4'; // RecordingPresets.HIGH_QUALITY writes AAC in .m4a
}

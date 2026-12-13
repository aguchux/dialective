import type { VdclPurpose, VdclReadiness, VdclVersionStatus } from '../../lib/types';

/**
 * Consent wording shown in the app. It must match the web's ConsentCards
 * (`frontend/components/vdcl/ConsentCards.tsx`): the version is stored on
 * each grant, so a licence always traces back to the exact words read.
 * Change both together and bump both versions.
 */
export const CONSENT_WORDING_VERSION = 'vdcl-consent-1.0';
export const TERMS_VERSION = 'vdcl-explainer-2.0';

export interface PurposeCard {
  purpose: VdclPurpose;
  title: string;
  summary: string;
  learnMore: string;
  /** Sensitive uses are listed apart and never pre-selected. */
  sensitive?: boolean;
}

export const PURPOSES: PurposeCard[] = [
  {
    purpose: 'ASR_TRAINING',
    title: 'Speech recognition',
    summary: 'Train systems that turn speech into text in your dialect.',
    learnMore:
      'Your recordings and their transcripts are used to teach models to understand your dialect. This is the main reason Dialect Library collects voice data, and it is what most subscribing organisations are after.',
  },
  {
    purpose: 'TTS_TRAINING',
    title: 'Speech synthesis',
    summary: 'Train systems that read text aloud in your dialect.',
    learnMore:
      'A synthesis model learns general patterns of how your dialect sounds. It is not trained to reproduce your specific voice — that would be voice cloning, which Dialect Library does not offer and this licence never permits.',
  },
  {
    purpose: 'LLM_TRAINING',
    title: 'Language model training',
    summary: 'Use the text of your transcripts to train language models.',
    learnMore:
      'This covers the written transcripts rather than the audio. Text in under-represented dialects is scarce, and this is how those dialects reach the models people use every day.',
  },
  {
    purpose: 'LINGUISTIC_RESEARCH',
    title: 'Academic research',
    summary: 'Allow universities and researchers to study your dialect.',
    learnMore:
      'Non-commercial research into how your dialect is spoken, how it varies by region, and how it is changing. Researchers get the same anonymised access as anyone else — they never learn who recorded what.',
  },
  {
    purpose: 'DATASET_REDISTRIBUTION',
    title: 'Onward licensing',
    summary: 'Allow an organisation that licenses your recordings to license them on to others.',
    learnMore:
      'Without this, a subscriber may only use your recordings themselves. With it, they may include them in datasets they license onward — which reaches further, but means Dialect Library has less direct sight of where your recordings end up. You can decline this and still allow everything else.',
    sensitive: true,
  },
  {
    purpose: 'PUBLIC_PROMOTION',
    title: 'Demos and marketing',
    summary: 'Allow short clips of your recordings to be played publicly.',
    learnMore:
      'Clips may appear in demonstrations, conference talks or marketing material showing what the dataset sounds like. Your name is never attached, but your voice would be audible to the public rather than only used inside a training pipeline.',
    sensitive: true,
  },
  {
    purpose: 'BIOMETRIC_PROCESSING',
    title: 'Speaker identification',
    summary: 'Allow processing that can tell one speaker apart from another.',
    learnMore:
      'Voiceprint and speaker-identification work treats your voice as something that identifies you, which is why it is regulated separately from ordinary speech data in many countries. Declining this does not affect any of the other uses. If you are unsure, leave it unticked — it is the most restrictive choice and you can grant it later in a new version.',
    sensitive: true,
  },
];

export function purposeTitle(purpose: VdclPurpose): string {
  return PURPOSES.find((p) => p.purpose === purpose)?.title ?? purpose;
}

/**
 * Where the trainer stands, in the order the Licence screen handles it:
 * - `withdrawn`: they ended the licence; re-licensing is a support matter.
 * - `in-flight`: a version is compiling or waiting to be signed.
 * - `needs-update`: recordings exist outside the active licence (or there is
 *   no licence yet) and a new version would cover them.
 * - `blocked`: a new version is needed but a requirement (e.g. KYC) is unmet.
 * - `current`: the active licence covers every eligible recording.
 * - `empty`: nothing to license yet.
 */
export type LicenceState =
  'withdrawn' | 'in-flight' | 'needs-update' | 'blocked' | 'current' | 'empty';

export function licenceState(r: VdclReadiness): LicenceState {
  if (r.existingAgreement?.withdrawnAt) return 'withdrawn';
  if (r.coverage.inFlightVersion) return 'in-flight';
  if (r.coverage.uncoveredCount > 0) return r.ready ? 'needs-update' : 'blocked';
  return r.coverage.activeVersion ? 'current' : 'empty';
}

/** True when the app should keep nudging the trainer to sign a new version. */
export function needsAttention(r: VdclReadiness | undefined): boolean {
  if (!r) return false;
  const state = licenceState(r);
  if (state === 'needs-update' || state === 'blocked') return true;
  // A version they still have to sign is their move too.
  return state === 'in-flight' && r.coverage.inFlightVersion?.status === 'PENDING_REVIEW';
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

/** The one-line nudge shown on Home and Trainings. */
export function nudgeText(r: VdclReadiness): string {
  const n = r.coverage.uncoveredCount;
  if (licenceState(r) === 'in-flight') {
    return 'Your new licence version is ready to review and sign.';
  }
  return r.coverage.activeVersion
    ? `${plural(n, 'new recording')} ${n === 1 ? 'is' : 'are'} not covered by your licence yet. Update it to include ${n === 1 ? 'it' : 'them'}.`
    : `You have ${plural(n, 'recording')} ready to license. Sign your Voice Dataset Contributor Licence to include ${n === 1 ? 'it' : 'them'}.`;
}

export interface StatusLabel {
  label: string;
  tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent';
}

export function versionStatusLabel(status: VdclVersionStatus): StatusLabel {
  switch (status) {
    case 'ACTIVE':
      return { label: 'In force', tone: 'good' };
    case 'DRAFT':
    case 'PENDING_COMPILATION':
      return { label: 'Preparing', tone: 'neutral' };
    case 'PENDING_REVIEW':
      return { label: 'Ready to sign', tone: 'accent' };
    case 'PENDING_COUNTERSIGNATURE':
      return { label: 'Binding', tone: 'warn' };
    case 'SUPERSEDED':
      return { label: 'Replaced', tone: 'neutral' };
    case 'SUSPENDED':
      return { label: 'Suspended', tone: 'bad' };
    case 'REJECTED':
      return { label: 'Sent back', tone: 'bad' };
    case 'WITHDRAWN':
      return { label: 'Withdrawn', tone: 'bad' };
    default:
      return { label: 'Updating', tone: 'warn' };
  }
}

/** Purposes to pre-tick for a new version: the ones the active one granted. */
export function carriedPurposes(previous: readonly VdclPurpose[] | undefined): VdclPurpose[] {
  const offered = new Set(PURPOSES.map((p) => p.purpose));
  return (previous ?? []).filter((p) => offered.has(p));
}

/** Text shared alongside the certificate image. */
export function shareMessage(licenceKey: string, version: number, verificationUrl: string): string {
  return `My Voice Dataset Contributor Licence ${licenceKey} (version ${version}) with Dialect Library. Verify it here: ${verificationUrl}`;
}

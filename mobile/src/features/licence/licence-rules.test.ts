import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { VdclReadiness } from '../../lib/types';
import {
  carriedPurposes,
  licenceState,
  needsAttention,
  nudgeText,
  shareMessage,
} from './licence-rules.ts';

function readiness(overrides: Partial<VdclReadiness> = {}): VdclReadiness {
  return {
    ready: true,
    blockers: [],
    inventory: null,
    dialectTags: ['ig-ng'],
    existingAgreement: { id: 'a1', licenceKey: 'L-1', withdrawnAt: null, activeVersionId: 'v1' },
    coverage: {
      activeVersion: { versionId: 'v1', version: 1, countersignedAt: 'x', recordingCount: 10 },
      inFlightVersion: null,
      uncoveredCount: 0,
    },
    ...overrides,
  };
}

const uncovered = (n: number, active = true) => ({
  activeVersion: active
    ? { versionId: 'v1', version: 1, countersignedAt: 'x', recordingCount: 10 }
    : null,
  inFlightVersion: null,
  uncoveredCount: n,
});

test('a licence covering everything is current and asks for nothing', () => {
  const r = readiness();
  assert.equal(licenceState(r), 'current');
  assert.equal(needsAttention(r), false);
});

test('new recordings outside the licence call for an update', () => {
  const r = readiness({ coverage: uncovered(3) });
  assert.equal(licenceState(r), 'needs-update');
  assert.equal(needsAttention(r), true);
  assert.match(nudgeText(r), /3 new recordings are not covered/);
});

test('an unmet requirement still nudges, as blocked', () => {
  const r = readiness({ ready: false, coverage: uncovered(1) });
  assert.equal(licenceState(r), 'blocked');
  assert.equal(needsAttention(r), true);
  assert.match(nudgeText(r), /1 new recording is not covered/);
});

test('no licence yet: the nudge asks for a first signature', () => {
  const r = readiness({ existingAgreement: null, coverage: uncovered(5, false) });
  assert.equal(licenceState(r), 'needs-update');
  assert.match(nudgeText(r), /Sign your Voice Dataset Contributor Licence/);
});

test('a version waiting for the signature is the trainer’s move', () => {
  const r = readiness({
    coverage: {
      ...uncovered(4),
      inFlightVersion: { versionId: 'v2', version: 2, status: 'PENDING_REVIEW' },
    },
  });
  assert.equal(licenceState(r), 'in-flight');
  assert.equal(needsAttention(r), true);
});

test('a compiling version is not nagged about', () => {
  const r = readiness({
    coverage: {
      ...uncovered(4),
      inFlightVersion: { versionId: 'v2', version: 2, status: 'PENDING_COMPILATION' },
    },
  });
  assert.equal(needsAttention(r), false);
});

test('a withdrawn licence is never nagged about', () => {
  const r = readiness({
    existingAgreement: { id: 'a1', licenceKey: 'L', withdrawnAt: 'x', activeVersionId: null },
    coverage: uncovered(9, false),
  });
  assert.equal(licenceState(r), 'withdrawn');
  assert.equal(needsAttention(r), false);
});

test('only offered purposes carry over to a new version', () => {
  assert.deepEqual(
    carriedPurposes(['ASR_TRAINING', 'VOICE_CLONING' as never, 'BIOMETRIC_PROCESSING']),
    ['ASR_TRAINING', 'BIOMETRIC_PROCESSING'],
  );
  assert.deepEqual(carriedPurposes(undefined), []);
});

test('the share text carries the verification link', () => {
  assert.match(
    shareMessage('DLVC-1', 2, 'https://x/verify/t'),
    /DLVC-1 \(version 2\).*https:\/\/x\/verify\/t/,
  );
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ACTIVITY_FILTERS, EARNING_FILTERS, ledgerLabel } from './ledger-labels.ts';

test('uses the web label for a known type', () => {
  assert.equal(ledgerLabel('TASK_LOCK'), 'DL held for task');
});

test('humanizes a type it does not know yet', () => {
  assert.equal(ledgerLabel('SOME_NEW_TYPE'), 'Some New Type');
});

test('starts every chip row with an unfiltered All', () => {
  for (const filters of [EARNING_FILTERS, ACTIVITY_FILTERS]) {
    assert.deepEqual(filters[0], { label: 'All', types: [] });
  }
});

test('keeps earnings chips to types /wallet/earnings accepts', () => {
  const allowed = new Set([
    'TRAINING_PAYOUT',
    'COURSE_COMPLETION_REWARD',
    'REFERRAL_COMMISSION',
    'REFERRAL_FUNDING_BONUS',
    'REFERRAL_PAYOUT_BONUS',
  ]);
  for (const f of EARNING_FILTERS) {
    for (const type of f.types) assert.ok(allowed.has(type), type);
  }
});

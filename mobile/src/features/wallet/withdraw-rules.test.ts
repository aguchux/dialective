import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PayoutAccount, PublicSettings } from '../../lib/types';
import {
  amountProblem,
  needsKyc,
  parseAmount,
  payoutMethodFor,
  railForAccount,
  railsFor,
} from './withdraw-rules.ts';

const on = {
  isPlatformPayoutEnabled: true,
  isFlutterwavePayoutsEnabled: false,
  isCryptoWithdrawalsEnabled: true,
} as PublicSettings;

function account(type: PayoutAccount['type'], country: string): PayoutAccount {
  return { id: 'a', type, country } as PayoutAccount;
}

test('bank is Nigeria only, mobile money everywhere else, stablecoin for everyone', () => {
  assert.deepEqual(
    railsFor('NG', on).map((r) => r.rail),
    ['bank', 'stablecoin'],
  );
  assert.deepEqual(
    railsFor('gh', on).map((r) => r.rail),
    ['mobile-money', 'stablecoin'],
  );
  assert.deepEqual(
    railsFor(null, on).map((r) => r.rail),
    ['stablecoin'],
  );
});

test('a rail is open only while its payout switch is on', () => {
  const off = { ...on, isPlatformPayoutEnabled: false, isCryptoWithdrawalsEnabled: false };
  assert.deepEqual(
    railsFor('NG', off).map((r) => r.open),
    [false, false],
  );
  const fwOnly = { ...off, isFlutterwavePayoutsEnabled: true };
  assert.equal(railsFor('KE', fwOnly)[0].open, true);
});

test('saved accounts map to the rail they pay out on', () => {
  assert.equal(railForAccount(account('BANK', 'NG')), 'bank');
  assert.equal(railForAccount(account('BANK', 'GH')), null);
  assert.equal(railForAccount(account('MOBILE_MONEY', 'GH')), 'mobile-money');
  assert.equal(railForAccount(account('MOBILE_MONEY', 'NG')), null);
  assert.equal(railForAccount(account('STABLECOIN_WALLET', '')), 'stablecoin');
  assert.equal(railForAccount(account('STRIPE_CONNECT', 'US')), null);
});

test('payout method matches what createWithdrawal records', () => {
  assert.equal(payoutMethodFor(account('BANK', 'NG')), 'BANK');
  assert.equal(payoutMethodFor(account('MOBILE_MONEY', 'GH')), 'MOBILE_MONEY');
  assert.equal(payoutMethodFor(account('STABLECOIN_WALLET', '')), 'CRYPTO_SAVED');
});

test('amounts are checked against the minimum and the withdrawable balance', () => {
  const limits = { minTokens: 5, withdrawableTokens: 40 };
  assert.equal(parseAmount('1,250.5'), 1250.5);
  assert.ok(Number.isNaN(parseAmount('12abc')));
  assert.equal(amountProblem(NaN, limits), 'Enter an amount.');
  assert.match(amountProblem(2, limits) ?? '', /minimum withdrawal is 5 DL/);
  assert.match(amountProblem(41, limits) ?? '', /up to 40 DL/);
  assert.equal(amountProblem(20, limits), null);
});

test('identity check follows the server gate', () => {
  const kyc = { isKycRequiredForWithdrawals: true, kycMinWithdrawalTokens: '10' } as PublicSettings;
  assert.equal(needsKyc(5, 'NOT_STARTED', kyc), false);
  assert.equal(needsKyc(10, 'NOT_STARTED', kyc), true);
  assert.equal(needsKyc(1, 'DECLINED', kyc), true);
  assert.equal(needsKyc(500, 'APPROVED', kyc), false);
  assert.equal(
    needsKyc(500, 'NOT_STARTED', { isKycRequiredForWithdrawals: false } as PublicSettings),
    false,
  );
});

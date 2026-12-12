import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  allowedStablecoinPairs,
  availableMethods,
  createBody,
  formProblem,
  otpBody,
} from './payout-rules.ts';

const all = {
  isFlutterwavePayoutsEnabled: true,
  isPlatformPayoutEnabled: true,
  isCryptoWithdrawalsEnabled: true,
};

test('offers Flutterwave bank and mobile money in its markets', () => {
  const methods = availableMethods('NG', all).map((m) => m.method);
  assert.deepEqual(methods, ['fw-bank', 'fw-momo', 'manual-bank', 'crypto']);
});

test('offers manual mobile money outside the Flutterwave markets', () => {
  const methods = availableMethods('CM', all).map((m) => m.method);
  assert.deepEqual(methods, ['manual-bank', 'manual-momo', 'crypto']);
});

test('offers nothing the admin has switched off', () => {
  assert.deepEqual(availableMethods('NG', {}), []);
});

test('honours the allowed currency and network lists', () => {
  const pairs = allowedStablecoinPairs({
    allowedWithdrawalCurrencies: 'usdt',
    allowedWithdrawalNetworks: 'TRC20, BEP20',
  });
  assert.deepEqual(pairs, { USDT: ['TRC20', 'BEP20'], USDC: [] });
});

test('sends only whitelisted fields to the OTP step', () => {
  const form = {
    method: 'fw-bank' as const,
    country: 'NG',
    currency: 'NGN',
    bankCode: '058',
    accountNumber: ' 0123456789 ',
  };
  assert.deepEqual(otpBody(form), {
    type: 'BANK',
    freeEntry: false,
    bankCode: '058',
    accountNumber: '0123456789',
  });
  assert.deepEqual(createBody(form, { otpRequestId: 'r1', code: '123456' }, true), {
    type: 'BANK',
    freeEntry: false,
    bankCode: '058',
    accountNumber: '0123456789',
    country: 'NG',
    currency: 'NGN',
    otpRequestId: 'r1',
    code: '123456',
    isDefault: true,
  });
});

test('a wallet carries no country or currency', () => {
  const body = createBody(
    {
      method: 'crypto',
      country: 'NG',
      currency: 'NGN',
      stablecoinAsset: 'USDT',
      stablecoinNetwork: 'TRC20',
      walletAddress: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    },
    { otpRequestId: 'r1', code: '123456' },
    false,
  );
  assert.equal('country' in body, false);
  assert.equal('currency' in body, false);
});

test('checks a wallet address against its network', () => {
  const base = {
    method: 'crypto' as const,
    country: '',
    currency: '',
    stablecoinAsset: 'USDT' as const,
  };
  assert.match(
    formProblem({
      ...base,
      stablecoinNetwork: 'ERC20',
      walletAddress: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    }) ?? '',
    /ERC20/,
  );
  assert.equal(
    formProblem({
      ...base,
      stablecoinNetwork: 'TRC20',
      walletAddress: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    }),
    null,
  );
});

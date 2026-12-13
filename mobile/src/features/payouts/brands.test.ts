import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  brandForAccount,
  brandForAsset,
  brandForMobileNetwork,
  brandForNetwork,
} from './brands.ts';

const account = {
  type: 'BANK' as const,
  mobileMoneyNetwork: null,
  stablecoinAsset: null,
};

test('coins and chains map to their logos, unknown ones to none', () => {
  assert.equal(brandForAsset('usdt'), 'usdt');
  assert.equal(brandForAsset('USDC'), 'usdc');
  assert.equal(brandForAsset('DAI'), null);
  assert.equal(brandForNetwork('BEP20'), 'bnb');
  assert.equal(brandForNetwork('trc20'), 'tron');
  assert.equal(brandForNetwork('SOL'), 'solana');
  assert.equal(brandForNetwork(null), null);
});

test('mobile-money operators match loosely and fall back to the generic phone', () => {
  assert.equal(brandForMobileNetwork('MTN'), 'mtn');
  assert.equal(brandForMobileNetwork('Airtel Money'), 'airtel');
  assert.equal(brandForMobileNetwork('VODAFONE'), 'vodafone');
  assert.equal(brandForMobileNetwork('tigo pesa'), 'tigo');
  assert.equal(brandForMobileNetwork('M-Pesa'), 'mobile-money');
  assert.equal(brandForMobileNetwork(null), 'mobile-money');
});

test('each payout account type gets its rail logo', () => {
  assert.equal(brandForAccount(account), 'bank');
  assert.equal(brandForAccount({ ...account, type: 'STRIPE_CONNECT' }), 'stripe');
  assert.equal(
    brandForAccount({ ...account, type: 'MOBILE_MONEY', mobileMoneyNetwork: 'MTN' }),
    'mtn',
  );
  assert.equal(
    brandForAccount({ ...account, type: 'STABLECOIN_WALLET', stablecoinAsset: 'USDC' }),
    'usdc',
  );
  assert.equal(
    brandForAccount({ ...account, type: 'STABLECOIN_WALLET', stablecoinAsset: null }),
    'crypto-wallet',
  );
});

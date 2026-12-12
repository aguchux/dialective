// Payout-account rules, kept in step with the web page
// (frontend/app/dashboard/payout-accounts/page.tsx) and the api DTOs
// (services/api/src/wallet/dto/{request-payout-account-setup-otp,
// create-payout-account}.dto.ts). The api stays authoritative; these only
// decide what to offer and give instant feedback. No runtime imports: the
// node test runner loads this file directly.
import type { PublicSettings } from '../../lib/types';

/** Flutterwave's fiat payout markets and their currencies. */
export const FLUTTERWAVE_COUNTRIES: Record<string, string> = {
  NG: 'NGN',
  GH: 'GHS',
  KE: 'KES',
  UG: 'UGX',
  ZA: 'ZAR',
  TZ: 'TZS',
};

export const MOBILE_MONEY_NETWORKS = ['MTN', 'AIRTEL', 'VODAFONE', 'TIGO'] as const;

export type StablecoinAsset = 'USDT' | 'USDC';
export type StablecoinNetwork = 'TRC20' | 'ERC20' | 'BEP20' | 'SOL' | 'POLYGON';

export const VALID_STABLECOIN_PAIRS: Record<StablecoinAsset, StablecoinNetwork[]> = {
  USDT: ['TRC20', 'ERC20', 'BEP20', 'SOL', 'POLYGON'],
  USDC: ['ERC20', 'BEP20', 'SOL', 'POLYGON'],
};

const ADDRESS_PATTERNS: Record<StablecoinNetwork, RegExp> = {
  TRC20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  ERC20: /^0x[0-9A-Fa-f]{40}$/,
  BEP20: /^0x[0-9A-Fa-f]{40}$/,
  POLYGON: /^0x[0-9A-Fa-f]{40}$/,
  SOL: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
};

export function isValidAddress(network: StablecoinNetwork, address: string): boolean {
  return ADDRESS_PATTERNS[network].test(address.trim());
}

function parseCsvUpper(value: string | null | undefined): string[] | null {
  if (!value) return null;
  const tokens = value
    .split(',')
    .map((v) => v.trim().toUpperCase())
    .filter(Boolean);
  return tokens.length > 0 ? tokens : null;
}

/** Asset/network pairs the admin currently allows (an unset list allows all). */
export function allowedStablecoinPairs(
  settings: PublicSettings | undefined,
): Record<StablecoinAsset, StablecoinNetwork[]> {
  const assets = parseCsvUpper(settings?.allowedWithdrawalCurrencies);
  const networks = parseCsvUpper(settings?.allowedWithdrawalNetworks);
  const out = { USDT: [], USDC: [] } as Record<StablecoinAsset, StablecoinNetwork[]>;
  for (const asset of Object.keys(VALID_STABLECOIN_PAIRS) as StablecoinAsset[]) {
    if (assets && !assets.includes(asset)) continue;
    out[asset] = VALID_STABLECOIN_PAIRS[asset].filter((n) => !networks || networks.includes(n));
  }
  return out;
}

export type PayoutMethod = 'fw-bank' | 'fw-momo' | 'manual-bank' | 'manual-momo' | 'crypto';

export interface MethodOption {
  method: PayoutMethod;
  title: string;
  text: string;
}

/**
 * What a trainer in `country` may add. Flutterwave covers its six markets
 * (bank with the account name confirmed by the bank, and mobile money);
 * a free-entry bank or mobile money account works anywhere the admin has
 * Bank Transfer payouts on; a USDT/USDC wallet works everywhere crypto
 * withdrawals are on. Stripe Connect is web-only.
 */
export function availableMethods(
  country: string | null,
  settings: PublicSettings | undefined,
): MethodOption[] {
  const options: MethodOption[] = [];
  const fw = !!country && country in FLUTTERWAVE_COUNTRIES && settings?.isFlutterwavePayoutsEnabled;
  if (fw) {
    options.push({
      method: 'fw-bank',
      title: 'Bank account',
      text: 'Paid by Flutterwave. We confirm the account name with your bank.',
    });
    options.push({
      method: 'fw-momo',
      title: 'Mobile money',
      text: 'Paid by Flutterwave to your mobile money wallet.',
    });
  }
  if (country && settings?.isPlatformPayoutEnabled) {
    options.push({
      method: 'manual-bank',
      title: 'Bank transfer',
      text: 'Any bank. Paid manually by the Dialect Library team.',
    });
    if (!fw) {
      options.push({
        method: 'manual-momo',
        title: 'Mobile money',
        text: 'Any mobile money provider. Paid manually by the team.',
      });
    }
  }
  const pairs = allowedStablecoinPairs(settings);
  if (settings?.isCryptoWithdrawalsEnabled && (pairs.USDT.length || pairs.USDC.length)) {
    options.push({
      method: 'crypto',
      title: 'USDT / USDC wallet',
      text: 'Paid in stablecoin to your own wallet address.',
    });
  }
  return options;
}

export interface PayoutForm {
  method: PayoutMethod;
  country: string;
  currency: string;
  bankCode?: string;
  bankName?: string;
  accountNumber?: string;
  mobileMoneyNetwork?: string;
  mobileMoneyNumber?: string;
  stablecoinAsset?: StablecoinAsset;
  stablecoinNetwork?: StablecoinNetwork;
  walletAddress?: string;
}

/**
 * The identifying fields, exactly as the setup OTP binds them. The OTP DTO
 * whitelists only these (the api rejects unknown fields), so country,
 * currency and isDefault are added only to the create body.
 */
export function otpBody(form: PayoutForm): Record<string, unknown> {
  switch (form.method) {
    case 'fw-bank':
      return {
        type: 'BANK',
        freeEntry: false,
        bankCode: form.bankCode,
        accountNumber: form.accountNumber?.trim(),
      };
    case 'manual-bank':
      return {
        type: 'BANK',
        freeEntry: true,
        bankName: form.bankName?.trim(),
        accountNumber: form.accountNumber?.trim(),
      };
    case 'fw-momo':
    case 'manual-momo':
      return {
        type: 'MOBILE_MONEY',
        freeEntry: form.method === 'manual-momo',
        mobileMoneyNetwork: form.mobileMoneyNetwork,
        mobileMoneyNumber: form.mobileMoneyNumber?.replace(/[\s()-]/g, ''),
      };
    case 'crypto':
      return {
        type: 'STABLECOIN_WALLET',
        stablecoinAsset: form.stablecoinAsset,
        stablecoinNetwork: form.stablecoinNetwork,
        walletAddress: form.walletAddress?.trim(),
      };
  }
}

export function createBody(
  form: PayoutForm,
  otp: { otpRequestId: string; code: string },
  isDefault: boolean,
): Record<string, unknown> {
  const base = otpBody(form);
  return {
    ...base,
    ...(form.method === 'crypto' ? {} : { country: form.country, currency: form.currency }),
    otpRequestId: otp.otpRequestId,
    code: otp.code,
    isDefault,
  };
}

/** A first problem with the form, or null when it is ready for the OTP step. */
export function formProblem(form: PayoutForm): string | null {
  switch (form.method) {
    case 'fw-bank':
      if (!form.bankCode) return 'Choose your bank.';
      if (!/^\d{6,20}$/.test(form.accountNumber?.trim() ?? '')) return 'Enter your account number.';
      return null;
    case 'manual-bank':
      if (!form.bankName?.trim()) return 'Enter your bank name.';
      if (!form.accountNumber?.trim()) return 'Enter your account number.';
      return null;
    case 'fw-momo':
    case 'manual-momo':
      if (!form.mobileMoneyNetwork?.trim()) return 'Choose your mobile money network.';
      if (!/^\+?\d{7,15}$/.test(form.mobileMoneyNumber?.replace(/[\s()-]/g, '') ?? ''))
        return 'Enter your mobile money number.';
      return null;
    case 'crypto':
      if (!form.stablecoinAsset || !form.stablecoinNetwork) return 'Choose a coin and network.';
      if (!isValidAddress(form.stablecoinNetwork, form.walletAddress ?? ''))
        return `That doesn't look like a ${form.stablecoinNetwork} address.`;
      return null;
  }
}

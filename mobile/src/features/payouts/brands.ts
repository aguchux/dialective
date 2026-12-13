import type { PayoutAccount } from '@/lib/types';

/**
 * Which logo a payout account, coin, chain or mobile-money operator shows.
 * Mirrors frontend/components/payments/PaymentBrandIcon.tsx so the web and
 * the app point at the same brand for the same account.
 */
export type PaymentBrand =
  | 'flutterwave'
  | 'stripe'
  | 'usdt'
  | 'usdc'
  | 'tron'
  | 'ethereum'
  | 'bnb'
  | 'solana'
  | 'polygon'
  | 'mtn'
  | 'airtel'
  | 'vodafone'
  | 'tigo'
  | 'bank'
  | 'mobile-money'
  | 'crypto-wallet';

export const BRAND_LABELS: Record<PaymentBrand, string> = {
  flutterwave: 'Flutterwave',
  stripe: 'Stripe',
  usdt: 'Tether (USDT)',
  usdc: 'USD Coin (USDC)',
  tron: 'Tron (TRC20)',
  ethereum: 'Ethereum (ERC20)',
  bnb: 'BNB Chain (BEP20)',
  solana: 'Solana',
  polygon: 'Polygon',
  mtn: 'MTN MoMo',
  airtel: 'Airtel Money',
  vodafone: 'Vodafone Cash',
  tigo: 'Tigo Pesa',
  bank: 'Bank account',
  'mobile-money': 'Mobile money',
  'crypto-wallet': 'Crypto wallet',
};

export function brandForAsset(asset: string | null | undefined): PaymentBrand | null {
  const a = asset?.toUpperCase();
  if (a === 'USDT') return 'usdt';
  if (a === 'USDC') return 'usdc';
  return null;
}

export function brandForNetwork(network: string | null | undefined): PaymentBrand | null {
  switch (network?.toUpperCase()) {
    case 'TRC20':
      return 'tron';
    case 'ERC20':
      return 'ethereum';
    case 'BEP20':
      return 'bnb';
    case 'SOL':
      return 'solana';
    case 'POLYGON':
      return 'polygon';
    default:
      return null;
  }
}

/** A mobile-money operator; one we have no logo for gets the generic phone. */
export function brandForMobileNetwork(network: string | null | undefined): PaymentBrand {
  const n = network?.toUpperCase() ?? '';
  if (n.includes('MTN')) return 'mtn';
  if (n.includes('AIRTEL')) return 'airtel';
  if (n.includes('VODAFONE')) return 'vodafone';
  if (n.includes('TIGO')) return 'tigo';
  return 'mobile-money';
}

export function brandForAccount(
  account: Pick<PayoutAccount, 'type' | 'mobileMoneyNetwork' | 'stablecoinAsset'>,
): PaymentBrand {
  switch (account.type) {
    case 'STRIPE_CONNECT':
      return 'stripe';
    case 'STABLECOIN_WALLET':
      return brandForAsset(account.stablecoinAsset) ?? 'crypto-wallet';
    case 'MOBILE_MONEY':
      return brandForMobileNetwork(account.mobileMoneyNetwork);
    default:
      return 'bank';
  }
}

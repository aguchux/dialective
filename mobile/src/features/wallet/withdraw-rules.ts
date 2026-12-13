// Withdrawal rules for the app. The api stays authoritative
// (services/api/src/wallet/wallet.controller.ts: requestWithdrawalOtp,
// createWithdrawal, validateFiatWithdrawalRequest); these only decide what
// to offer and give instant feedback. No runtime imports: the node test
// runner loads this file directly.
//
// Three ways out, each paid by the Dialect Library team (never a P2P sale):
// - Bank: Nigeria only.
// - Mobile money: every other country with a saved mobile money account.
// - Stablecoin (USDT/USDC): everyone.
import type { PayoutAccount, PublicSettings } from '../../lib/types';

export type WithdrawRail = 'bank' | 'mobile-money' | 'stablecoin';

export const BANK_COUNTRY = 'NG';

export interface RailOption {
  rail: WithdrawRail;
  title: string;
  text: string;
  /** False while the admin has this rail switched off. */
  open: boolean;
}

/** The rail a saved account pays out on, or null when the app does not offer it. */
export function railForAccount(account: PayoutAccount): WithdrawRail | null {
  const country = account.country?.toUpperCase() ?? '';
  if (account.type === 'BANK') return country === BANK_COUNTRY ? 'bank' : null;
  if (account.type === 'MOBILE_MONEY')
    return country && country !== BANK_COUNTRY ? 'mobile-money' : null;
  if (account.type === 'STABLECOIN_WALLET') return 'stablecoin';
  return null; // Stripe Connect stays on the web.
}

/** The rails a trainer in `country` sees, in display order. */
export function railsFor(
  country: string | null | undefined,
  settings: PublicSettings | undefined,
): RailOption[] {
  const code = country?.toUpperCase() ?? '';
  const fiatOpen = !!(settings?.isPlatformPayoutEnabled || settings?.isFlutterwavePayoutsEnabled);
  const rails: RailOption[] = [];
  if (code === BANK_COUNTRY) {
    rails.push({
      rail: 'bank',
      title: 'Bank account',
      text: 'To your Nigerian bank account.',
      open: fiatOpen,
    });
  } else if (code) {
    rails.push({
      rail: 'mobile-money',
      title: 'Mobile money',
      text: 'To your mobile money wallet.',
      open: fiatOpen,
    });
  }
  rails.push({
    rail: 'stablecoin',
    title: 'Stablecoin',
    text: 'USDT or USDC to your own wallet address.',
    open: !!settings?.isCryptoWithdrawalsEnabled,
  });
  return rails;
}

/** The `payoutMethod` createWithdrawal expects for a saved account. */
export function payoutMethodFor(account: PayoutAccount): 'BANK' | 'MOBILE_MONEY' | 'CRYPTO_SAVED' {
  if (account.type === 'STABLECOIN_WALLET') return 'CRYPTO_SAVED';
  if (account.type === 'MOBILE_MONEY') return 'MOBILE_MONEY';
  return 'BANK';
}

/** Parses a typed amount; NaN for anything that is not a plain positive number. */
export function parseAmount(text: string): number {
  const cleaned = text.replace(/,/g, '').trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

/** Why `amount` cannot be withdrawn yet, or null when it can be sent to the api. */
export function amountProblem(
  amount: number,
  limits: { minTokens: number; withdrawableTokens: number },
): string | null {
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter an amount.';
  if (amount < limits.minTokens) return `The minimum withdrawal is ${limits.minTokens} DL.`;
  if (amount > limits.withdrawableTokens) {
    return `You can withdraw up to ${limits.withdrawableTokens} DL right now.`;
  }
  return null;
}

/** True when this amount needs an approved identity check first. */
export function needsKyc(
  amount: number,
  kycStatus: string | null | undefined,
  settings: PublicSettings | undefined,
): boolean {
  if (kycStatus === 'APPROVED') return false;
  if (!settings?.isKycRequiredForWithdrawals) return false;
  if (kycStatus === 'DECLINED' || kycStatus === 'EXPIRED' || kycStatus === 'ABANDONED') return true;
  return amount >= Number(settings.kycMinWithdrawalTokens ?? 0);
}

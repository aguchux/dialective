import type { PayoutAccount } from '@/lib/types';

/** A saved payout account's title and masked detail line. */
export function describeAccount(account: PayoutAccount): { title: string; detail: string } {
  switch (account.type) {
    case 'BANK':
      return {
        title: account.bankName ?? 'Bank account',
        detail: [account.accountName, account.accountNumberMasked].filter(Boolean).join(' · '),
      };
    case 'MOBILE_MONEY':
      return {
        title: `${account.mobileMoneyNetwork ?? ''} mobile money`.trim(),
        detail: account.mobileMoneyNumberMasked ?? '',
      };
    case 'STABLECOIN_WALLET':
      return {
        title: `${account.stablecoinAsset} on ${account.stablecoinNetwork}`,
        detail: account.walletAddressMasked ?? '',
      };
    default:
      return { title: 'Stripe', detail: account.stripePayoutsEnabled ? 'Ready' : 'Setup pending' };
  }
}

import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate, humanizeEnum } from '@/lib/format';
import { openWeb } from '@/lib/links';
import { queryKeys, usePayoutAccounts } from '@/lib/queries';
import type { OtpRequestResult, PayoutAccount } from '@/lib/types';
import { space, useTheme } from '@/theme';

function describe(account: PayoutAccount): { title: string; detail: string } {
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

/**
 * Saved payout accounts: set the default or delete one (each approved with
 * a code in a pull-up sheet), or add a new one. Nothing here moves money; withdrawals use these
 * accounts from the web wallet.
 */
export default function PayoutAccountsScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const accounts = usePayoutAccounts();
  const { refetch } = accounts;
  const sentTo = user?.phoneVerified ? 'your email and phone' : 'your email';

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.payoutAccounts });

  // The default decides where withdrawals go, so switching it is approved
  // with a code; api clears the old default in the same transaction.
  async function makeDefault(account: PayoutAccount) {
    const { title } = describe(account);
    const done = await feedback.otp({
      title: 'Make this your default?',
      message: `${title} will receive your withdrawals by default.`,
      icon: 'star',
      confirmFirst: true,
      sentTo,
      confirmLabel: 'Make default',
      request: () => api.post<OtpRequestResult>(`/payout-accounts/${account.id}/default/otp`),
      verify: (code, otpRequestId) =>
        api.post<PayoutAccount>(`/payout-accounts/${account.id}/default`, { otpRequestId, code }),
      successToast: `${title} is now your default`,
    });
    if (done !== null) void refresh();
  }

  async function remove(account: PayoutAccount) {
    const { title } = describe(account);
    const done = await feedback.otp({
      title: 'Delete this payout method?',
      message: `${title} will be removed. You can add it again later.`,
      icon: 'trash',
      tone: 'danger',
      confirmFirst: true,
      sentTo,
      confirmLabel: 'Delete payout method',
      request: () => api.post<OtpRequestResult>(`/payout-accounts/${account.id}/delete/otp`),
      verify: (code, otpRequestId) =>
        api.delete(`/payout-accounts/${account.id}`, { otpRequestId, code }),
      successToast: 'Payout method deleted',
    });
    if (done !== null) void refresh();
  }

  const list = accounts.data ?? [];

  return (
    <Screen refreshing={accounts.isRefetching} onRefresh={() => void refetch()}>
      <SubHeader title="Payout accounts" />
      <Body muted>
        Where your withdrawals are paid. Adding, deleting or changing the default account is
        approved with a 6-digit code we send to your email.
      </Body>
      {!user?.phoneVerified ? (
        <Card>
          <Body>Verify your phone number first, so codes reach you by SMS or WhatsApp too.</Body>
          <Button label="Verify phone" variant="secondary" onPress={() => router.push('/phone')} />
        </Card>
      ) : null}
      <ErrorBanner message={accounts.error ? errorMessage(accounts.error) : null} />

      {list.map((account) => {
        const { title, detail } = describe(account);
        return (
          <Card key={account.id}>
            <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
              <Text style={{ flex: 1, color: t.ink, fontSize: 16, fontWeight: '900' }}>
                {title}
              </Text>
              {account.isDefault ? <Badge label="Default" tone="accent" /> : null}
            </View>
            {detail ? <Body muted>{detail}</Body> : null}
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              <Badge
                label={humanizeEnum(account.verificationStatus)}
                tone={
                  account.verificationStatus === 'VERIFIED'
                    ? 'good'
                    : account.verificationStatus === 'FAILED'
                      ? 'bad'
                      : 'warn'
                }
              />
              <Badge
                label={
                  account.country === 'ZZ'
                    ? 'Any country'
                    : `${account.country} · ${account.currency}`
                }
              />
            </View>
            <Body muted>Added {formatDate(account.createdAt)}</Body>
            {account.type === 'STRIPE_CONNECT' && !account.stripePayoutsEnabled ? (
              <Button
                label="Finish Stripe setup on the web"
                variant="secondary"
                onPress={() => void openWeb('/dashboard/payout-accounts')}
              />
            ) : null}
            {!account.isDefault ? (
              <Button
                label="Set as default"
                variant="secondary"
                onPress={() => void makeDefault(account)}
              />
            ) : null}
            <Button label="Delete" variant="danger" onPress={() => void remove(account)} />
          </Card>
        );
      })}

      {!accounts.isLoading && list.length === 0 ? <Body muted>No payout accounts yet.</Body> : null}

      <Button label="Add payout method" onPress={() => router.push('/payout-account-add')} />
    </Screen>
  );
}

import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { SubHeader } from '@/components/SubHeader';
import { Badge, Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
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
 * Saved payout accounts: set the default, delete (email/SMS code, like the
 * web), or add a new one. Nothing here moves money; withdrawals use these
 * accounts from the web wallet.
 */
export default function PayoutAccountsScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const accounts = usePayoutAccounts();
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; otpRequestId: string } | null>(null);
  const [code, setCode] = useState('');
  const { refetch } = accounts;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  async function act(id: string, action: () => Promise<unknown>, fallback: string) {
    setError(null);
    setBusyId(id);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: queryKeys.payoutAccounts });
    } catch (err) {
      setError(errorMessage(err, fallback));
    } finally {
      setBusyId(null);
    }
  }

  // PATCH only sets the flag on one row, so clear the old default first.
  const makeDefault = (account: PayoutAccount) =>
    act(
      account.id,
      async () => {
        const others = (accounts.data ?? []).filter((a) => a.isDefault && a.id !== account.id);
        for (const other of others) {
          await api.patch(`/payout-accounts/${other.id}`, { isDefault: false });
        }
        await api.patch(`/payout-accounts/${account.id}`, { isDefault: true });
      },
      'We could not change the default account.',
    );

  const startDelete = (account: PayoutAccount) =>
    Alert.alert('Delete this payout method?', describe(account).title, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Send code',
        style: 'destructive',
        onPress: () =>
          void act(
            account.id,
            async () => {
              const otp = await api.post<OtpRequestResult>(
                `/payout-accounts/${account.id}/delete/otp`,
              );
              setCode('');
              setDeleting({ id: account.id, otpRequestId: otp.otpRequestId });
            },
            'We could not send a code.',
          ),
      },
    ]);

  const confirmDelete = () => {
    if (!deleting) return;
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }
    void act(
      deleting.id,
      async () => {
        await api.delete(`/payout-accounts/${deleting.id}`, {
          otpRequestId: deleting.otpRequestId,
          code,
        });
        setDeleting(null);
      },
      'That code did not work.',
    );
  };

  const list = accounts.data ?? [];

  return (
    <Screen refreshing={accounts.isRefetching} onRefresh={() => void refetch()}>
      <SubHeader title="Payout accounts" />
      <Body muted>
        Where your withdrawals are paid. Adding an account needs a 6-digit code we send to your
        verified phone or email.
      </Body>
      {!user?.phoneVerified ? (
        <Card>
          <Body>Verify your phone number first, so codes reach you by SMS or WhatsApp too.</Body>
          <Button label="Verify phone" variant="secondary" onPress={() => router.push('/phone')} />
        </Card>
      ) : null}
      <ErrorBanner message={error ?? (accounts.error ? errorMessage(accounts.error) : null)} />

      {deleting ? (
        <Card>
          <Body>We sent a 6-digit code to confirm deleting this payout method.</Body>
          <Field
            label="Code"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
          />
          <Button
            label="Delete payout method"
            variant="danger"
            loading={busyId === deleting.id}
            onPress={confirmDelete}
          />
          <Button label="Keep it" variant="ghost" onPress={() => setDeleting(null)} />
        </Card>
      ) : null}

      {list.map((account) => {
        const { title, detail } = describe(account);
        const busy = busyId === account.id;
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
                loading={busy}
                onPress={() => void makeDefault(account)}
              />
            ) : null}
            <Button
              label="Delete"
              variant="danger"
              disabled={busy}
              onPress={() => startDelete(account)}
            />
          </Card>
        );
      })}

      {!accounts.isLoading && list.length === 0 ? <Body muted>No payout accounts yet.</Body> : null}

      <Button label="Add payout method" onPress={() => router.push('/payout-account-add')} />
    </Screen>
  );
}

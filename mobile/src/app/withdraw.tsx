import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Line } from '@/components/Metric';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Badge, Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { describeAccount } from '@/features/payouts/account-label';
import { AccountBrandIcon, BrandIcon } from '@/features/payouts/BrandIcon';
import {
  amountProblem,
  needsKyc,
  parseAmount,
  payoutMethodFor,
  railForAccount,
  railsFor,
  type WithdrawRail,
} from '@/features/wallet/withdraw-rules';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { useDashboard, usePayoutAccounts, usePublicSettings } from '@/lib/queries';
import type { Country, OtpRequestResult, PayoutAccount } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

/**
 * Withdraw DL to a saved payout account: a Nigerian bank account, mobile
 * money elsewhere, or a USDT/USDC wallet for everyone. Each request is
 * approved with an emailed code, held from the balance at once, and paid by
 * the Dialect Library team (never a P2P sale); a rejected request is
 * refunded. The api re-checks every rule shown here.
 */
export default function WithdrawScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const dashboard = useDashboard();
  const accounts = usePayoutAccounts();
  const settings = usePublicSettings();
  const countries = useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: () => api.get<Country[]>('/geo/countries', undefined, false),
    staleTime: 60 * 60_000,
  });

  const refetchAccounts = accounts.refetch;
  const refetchDashboard = dashboard.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetchAccounts();
      void refetchDashboard();
    }, [refetchAccounts, refetchDashboard]),
  );

  const country = countries.data?.find((c) => c.id === user?.countryId)?.code ?? null;
  const s = settings.data;
  const d = dashboard.data;
  const rails = railsFor(country, s);

  const [picked, setPicked] = useState<WithdrawRail | null>(null);
  const rail = picked ?? rails.find((r) => r.open)?.rail ?? null;
  const railAccounts = (accounts.data ?? []).filter((a) => railForAccount(a) === rail);
  const [accountId, setAccountId] = useState<string | null>(null);
  const account: PayoutAccount | undefined =
    railAccounts.find((a) => a.id === accountId) ??
    railAccounts.find((a) => a.isDefault) ??
    railAccounts[0];

  const [amountText, setAmountText] = useState('');
  const amount = parseAmount(amountText);
  const minTokens = Number(d?.minWithdrawalTokens ?? 0);
  const withdrawableTokens = Math.max(0, Number(d?.withdrawableBalanceTokens ?? 0));
  const problem = amountText ? amountProblem(amount, { minTokens, withdrawableTokens }) : null;
  const kycBlocked = Number.isFinite(amount) && needsKyc(amount, user?.kycStatus, s);
  const minTasks = d?.minCompletedTasksForWithdrawal ?? 0;
  const tasksShort = minTasks > 0 && (d?.completedTasksForWithdrawal ?? 0) < minTasks;
  const railOpen = rails.find((r) => r.rail === rail)?.open ?? false;
  const sentTo = user?.phoneVerified ? 'your email or phone' : 'your email';

  const ready =
    !!account &&
    railOpen &&
    !kycBlocked &&
    !tasksShort &&
    amountProblem(amount, { minTokens, withdrawableTokens }) === null;

  async function submit() {
    if (!account || !ready) return;
    const { title, detail } = describeAccount(account);
    const body = {
      tokenAmount: amount,
      payoutMethod: payoutMethodFor(account),
      payoutAccountId: account.id,
    };
    const done = await feedback.otp<{ withdrawalId: string; status: string }>({
      title: `Withdraw ${formatDl(amount)}?`,
      message: `To ${title}${detail ? ` (${detail})` : ''}. It leaves your balance now and the Dialect Library team pays it.`,
      icon: 'arrow-up-circle',
      confirmFirst: true,
      sentTo,
      confirmLabel: 'Confirm withdrawal',
      request: () => api.post<OtpRequestResult>('/wallet/withdrawals/otp', body),
      verify: (code, otpRequestId) =>
        api.post<{ withdrawalId: string; status: string }>('/wallet/withdrawals', {
          ...body,
          otpRequestId,
          code,
        }),
      successToast: 'Withdrawal requested',
    });
    if (done === null) return;
    void queryClient.invalidateQueries({ queryKey: ['wallet'] });
    router.back();
  }

  if (s?.withdrawalsEnabled === false) {
    return (
      <Screen>
        <SubHeader title="Withdraw" />
        <Card>
          <Text style={[styles.h2, { color: t.ink }]}>Withdrawals are paused</Text>
          <Body muted>
            {s.withdrawalsDisabledMessage ?? 'Please check back soon. Your balance is safe.'}
          </Body>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <SubHeader title="Withdraw" />
      {dashboard.error ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}

      <Card>
        <Line label="Withdrawable now" value={d ? formatDl(withdrawableTokens) : '—'} />
        <Line label="Minimum withdrawal" value={d ? formatDl(minTokens) : '—'} />
        {minTasks > 0 ? (
          <Line
            label="Completed tasks"
            value={`${d?.completedTasksForWithdrawal ?? 0} / ${minTasks}`}
          />
        ) : null}
      </Card>
      {tasksShort ? (
        <Body muted>
          Complete {minTasks - (d?.completedTasksForWithdrawal ?? 0)} more tasks to unlock
          withdrawals.
        </Body>
      ) : null}

      <Text style={[styles.h2, { color: t.ink }]}>Pay me by</Text>
      <View style={{ gap: space.sm }}>
        {rails.map((r) => {
          const selected = r.rail === rail;
          return (
            <Pressable
              key={r.rail}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: !r.open }}
              accessibilityLabel={`${r.title}. ${r.open ? r.text : 'Not available right now'}`}
              disabled={!r.open}
              onPress={() => {
                setPicked(r.rail);
                setAccountId(null);
              }}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? t.accentSoft : t.surface,
                  borderColor: selected ? t.accent : t.line,
                  opacity: r.open ? 1 : 0.55,
                },
              ]}
            >
              <BrandIcon
                brand={
                  r.rail === 'stablecoin' ? 'usdt' : r.rail === 'bank' ? 'bank' : 'mobile-money'
                }
                size={28}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.optionTitle, { color: t.ink }]}>{r.title}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>
                  {r.open ? r.text : 'Not available right now'}
                </Text>
              </View>
              {selected ? <Ionicons name="checkmark-circle" size={20} color={t.accent} /> : null}
            </Pressable>
          );
        })}
      </View>

      {rail ? (
        <>
          <Text style={[styles.h2, { color: t.ink }]}>To</Text>
          {railAccounts.length === 0 ? (
            <Card>
              <Body muted>
                {rail === 'bank'
                  ? 'Save your Nigerian bank account first.'
                  : rail === 'mobile-money'
                    ? 'Save your mobile money number first.'
                    : 'Save your USDT or USDC wallet address first.'}
              </Body>
              <Button
                variant="secondary"
                label="Add a payout account"
                onPress={() => router.push('/payout-account-add')}
              />
            </Card>
          ) : (
            <View style={{ gap: space.sm }}>
              {railAccounts.map((a) => {
                const { title, detail } = describeAccount(a);
                const selected = a.id === account?.id;
                return (
                  <Pressable
                    key={a.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${title} ${detail}`}
                    onPress={() => setAccountId(a.id)}
                    style={[
                      styles.option,
                      {
                        backgroundColor: selected ? t.accentSoft : t.surface,
                        borderColor: selected ? t.accent : t.line,
                      },
                    ]}
                  >
                    <AccountBrandIcon account={a} size={28} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.optionTitle, { color: t.ink }]}>{title}</Text>
                      {detail ? (
                        <Text style={{ color: t.muted, fontSize: 13 }}>{detail}</Text>
                      ) : null}
                    </View>
                    {a.isDefault ? <Badge label="Default" /> : null}
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={20} color={t.accent} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      ) : null}

      <Field
        label="Amount (DL)"
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        placeholder={minTokens ? `At least ${minTokens}` : '0'}
        error={problem}
        hint={
          Number.isFinite(amount) && amount > 0 && d?.localCurrency && d.balanceInLocalCurrency
            ? `≈ ${formatMoney(
                (amount * Number(d.balanceInLocalCurrency)) / Math.max(Number(d.balance), 1e-9),
                d.localCurrency.code,
              )}`
            : undefined
        }
      />
      {withdrawableTokens > 0 ? (
        <Button
          variant="ghost"
          label={`Use all ${formatDl(withdrawableTokens)}`}
          onPress={() => setAmountText(String(withdrawableTokens))}
        />
      ) : null}

      {kycBlocked ? (
        <Card>
          <Body>Verify your identity before withdrawing this amount.</Body>
          <Button
            variant="secondary"
            label="Verify identity"
            onPress={() => router.push('/verify-identity')}
          />
        </Card>
      ) : null}

      <Button label="Withdraw" disabled={!ready} onPress={() => void submit()} />
      <Body muted>
        The Dialect Library team reviews and pays every withdrawal. The amount is held from your
        balance until then, and refunded if a withdrawal is declined.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 18, fontWeight: '900' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  optionTitle: { fontSize: 16, fontWeight: '800' },
});

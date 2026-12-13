import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Text } from 'react-native';

import { Metric, MetricGrid, num } from '@/components/Metric';
import { SubHeader } from '@/components/SubHeader';
import { ErrorBanner, Screen } from '@/components/ui';
import { RecentLedger } from '@/features/wallet/RecentLedger';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { useDashboard, useWalletActivity } from '@/lib/queries';
import { useTheme } from '@/theme';

/** Dial token metrics and the newest transactions; See more opens them all. */
export default function TokensScreen() {
  const t = useTheme();
  const dashboard = useDashboard();
  const activity = useWalletActivity();

  const refetchAll = useCallback(() => {
    void dashboard.refetch();
    void activity.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, []);
  useFocusEffect(refetchAll);

  const d = dashboard.data;
  return (
    <Screen refreshing={dashboard.isRefetching || activity.isRefetching} onRefresh={refetchAll}>
      <SubHeader title="Tokens" />
      {dashboard.error ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}
      <MetricGrid>
        <Metric
          icon="wallet"
          label="Available"
          value={d ? formatDl(d.balance, 0) : '—'}
          sub={
            d?.localCurrency && d.balanceInLocalCurrency
              ? `≈ ${formatMoney(d.balanceInLocalCurrency, d.localCurrency.code)}`
              : 'spendable now'
          }
        />
        <Metric
          icon="lock-closed"
          label="Held"
          value={d ? formatDl(d.lockedBalance, 0) : '—'}
          sub="staked on tasks in review"
        />
        <Metric
          icon="sparkles"
          label="Tokens earned"
          value={d ? formatDl(d.totalTokensSinceJoin, 0) : '—'}
          sub="new value since you joined"
        />
        <Metric
          icon="add-circle"
          label="Other credits"
          value={d?.otherCreditsTokens !== undefined ? formatDl(d.otherCreditsTokens, 0) : '—'}
          sub="top-ups and transfers in"
        />
        <Metric
          icon="cash"
          label="Funded"
          value={d?.fundedTokens !== undefined ? formatDl(d.fundedTokens, 0) : '—'}
          sub="bought with card, crypto or credit"
        />
        <Metric
          icon="arrow-up-circle"
          label="Paid out"
          value={d ? formatDl(d.paidOutTokens, 0) : '—'}
          sub={
            d && num(d.pendingPayoutTokens) > 0
              ? `${formatDl(d.pendingPayoutTokens, 0)} pending`
              : 'cashed out so far'
          }
        />
      </MetricGrid>
      {d ? (
        <Text style={{ color: t.muted, fontSize: 13 }}>
          1 DL = ${num(d.tokenUsdRate).toLocaleString('en-US', { maximumFractionDigits: 4 })} USD.
          Each training task stakes {formatDl(d.taskTokenCost)}; you get it back once the recording
          is scored or rejected, plus any reward.
        </Text>
      ) : null}
      <RecentLedger
        title="Recent transactions"
        query={activity}
        onSeeMore={() => router.push('/transactions')}
        emptyText="No transactions yet."
      />
    </Screen>
  );
}

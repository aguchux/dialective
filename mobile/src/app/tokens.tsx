import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Metric, MetricGrid, num } from '@/components/Metric';
import { SubHeader } from '@/components/SubHeader';
import { ErrorBanner } from '@/components/ui';
import { ACTIVITY_FILTERS } from '@/features/wallet/ledger-labels';
import { LedgerList, ledgerDownload } from '@/features/wallet/LedgerList';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import { useDashboard, useWalletActivity } from '@/lib/queries';
import { space, useTheme } from '@/theme';

/** Dial token metrics and every wallet transaction, searchable and filterable. */
export default function TokensScreen() {
  const t = useTheme();
  const dashboard = useDashboard();
  const [search, setSearch] = useState('');
  const [filterIndex, setFilterIndex] = useState(0);
  const q = useDebounced(search.trim(), 350);
  const activity = useWalletActivity(q, ACTIVITY_FILTERS[filterIndex].types);

  useFocusEffect(
    useCallback(() => {
      void dashboard.refetch();
      void activity.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
    }, []),
  );

  const d = dashboard.data;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <LedgerList
        query={activity}
        bottomInset={space.xxl}
        onRefresh={() => void dashboard.refetch()}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search transactions"
        filters={ACTIVITY_FILTERS}
        download={ledgerDownload(
          'token-transactions',
          '/wallet/activity',
          q,
          ACTIVITY_FILTERS[filterIndex].types,
        )}
        filterIndex={filterIndex}
        onFilter={setFilterIndex}
        emptyText={q ? `No transactions match “${q}”.` : 'No transactions yet.'}
        header={
          <View style={{ gap: space.lg }}>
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
                value={
                  d?.otherCreditsTokens !== undefined ? formatDl(d.otherCreditsTokens, 0) : '—'
                }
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
                1 DL = ${num(d.tokenUsdRate).toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                USD. Each training task stakes {formatDl(d.taskTokenCost)}; you get it back once the
                recording is scored or rejected, plus any reward.
              </Text>
            ) : null}
            <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>Transactions</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

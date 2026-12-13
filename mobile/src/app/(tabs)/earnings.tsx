import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { BarChart } from '@/components/BarChart';
import { useLauncherClearance } from '@/components/launcher';
import { Metric, MetricGrid, num } from '@/components/Metric';
import { Card, ErrorBanner } from '@/components/ui';
import { EARNING_FILTERS } from '@/features/wallet/ledger-labels';
import { LedgerList, ledgerDownload } from '@/features/wallet/LedgerList';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import { useDashboard, useEarnings, useEarningsChart, useReport } from '@/lib/queries';
import type { EarningsRange } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

const RANGES: { key: EarningsRange; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

export default function EarningsScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const [range, setRange] = useState<EarningsRange>('month');
  const [search, setSearch] = useState('');
  const [filterIndex, setFilterIndex] = useState(0);
  const q = useDebounced(search.trim(), 350);
  const dashboard = useDashboard();
  const report = useReport();
  const chart = useEarningsChart(range);
  const history = useEarnings(q, EARNING_FILTERS[filterIndex].types);

  const refetchHeader = useCallback(() => {
    void dashboard.refetch();
    void report.refetch();
    void chart.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, []);

  useFocusEffect(
    useCallback(() => {
      refetchHeader();
      void history.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
    }, []),
  );

  const d = dashboard.data;
  const r = report.data?.totals;
  const buckets = (chart.data?.buckets ?? []).map((b) => ({
    label: b.label,
    amount: num(b.amount),
  }));
  const rangeTotal = buckets.reduce((sum, b) => sum + b.amount, 0);
  const thisMonth = d?.monthlyEarnings?.at(-1)?.amount;
  const perRecording =
    r && r.scoredRecordings > 0 ? num(r.trainingEarningsTokens) / r.scoredRecordings : null;
  // Local value per DL, taken from the api's own balance conversion so the
  // app never re-derives the token and FX rates itself.
  const rate = d && num(d.balance) > 0 ? num(d.balanceInLocalCurrency) / num(d.balance) : 0;
  const error = dashboard.error ?? chart.error;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <LedgerList
        query={history}
        bottomInset={clearance}
        onRefresh={refetchHeader}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search earnings"
        filters={EARNING_FILTERS}
        download={ledgerDownload(
          'earnings',
          '/wallet/earnings',
          q,
          EARNING_FILTERS[filterIndex].types,
        )}
        filterIndex={filterIndex}
        onFilter={setFilterIndex}
        emptyText={
          q ? `No earnings match “${q}”.` : 'No earnings yet. Approved recordings earn Dial.'
        }
        header={
          <View style={{ gap: space.lg }}>
            <AppHeader title="Earnings" />
            {error ? <ErrorBanner message={errorMessage(error)} /> : null}

            <MetricGrid>
              <Metric
                icon="mic"
                label="Training"
                value={d ? formatDl(d.trainingEarningsTokens, 0) : '—'}
                sub={
                  perRecording !== null
                    ? `≈ ${formatDl(perRecording)} per scored recording`
                    : 'from scored recordings'
                }
              />
              <Metric
                icon="people"
                label="Referrals"
                value={d ? formatDl(d.referralEarningsTokens, 0) : '—'}
                sub={d ? `${d.referrals.invitedCount} invited` : 'from people you invited'}
              />
              <Metric
                icon="calendar"
                label="This month"
                value={thisMonth !== undefined ? formatDl(thisMonth, 0) : '—'}
                sub={
                  d?.localCurrency && thisMonth !== undefined && rate > 0
                    ? `≈ ${formatMoney(num(thisMonth) * rate, d.localCurrency.code)}`
                    : 'earned so far'
                }
              />
              <Metric
                icon="infinite"
                label="All time"
                value={d ? formatDl(d.totalTokensSinceJoin, 0) : '—'}
                sub="every credit since you joined"
              />
            </MetricGrid>

            <Card>
              <View style={styles.ranges}>
                {RANGES.map((option) => {
                  const selected = option.key === range;
                  return (
                    <Pressable
                      key={option.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setRange(option.key)}
                      style={[
                        styles.range,
                        { backgroundColor: selected ? t.accent : t.surfaceMuted },
                      ]}
                    >
                      <Text style={{ color: selected ? t.onAccent : t.ink, fontWeight: '800' }}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.total, { color: t.ink }]}>{formatDl(rangeTotal)}</Text>
              {chart.isLoading ? (
                <ActivityIndicator color={t.accent} />
              ) : (
                <BarChart buckets={buckets} height={140} />
              )}
            </Card>

            <Text style={[styles.h2, { color: t.ink }]}>All earnings</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 18, fontWeight: '900' },
  ranges: { flexDirection: 'row', gap: space.xs },
  range: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm },
  total: { fontSize: 26, fontWeight: '900' },
});

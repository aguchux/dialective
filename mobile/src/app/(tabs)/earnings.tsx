import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BarChart } from '@/components/BarChart';
import { useLauncherClearance } from '@/components/launcher';
import { Metric, MetricGrid, num } from '@/components/Metric';
import { Card, ErrorBanner, Screen } from '@/components/ui';
import { RecentLedger } from '@/features/wallet/RecentLedger';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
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
  const dashboard = useDashboard();
  const report = useReport();
  const chart = useEarningsChart(range);
  const recent = useEarnings();

  const refetchAll = useCallback(() => {
    void dashboard.refetch();
    void report.refetch();
    void chart.refetch();
    void recent.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, []);

  useFocusEffect(refetchAll);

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
    <Screen
      refreshing={dashboard.isRefetching || recent.isRefetching}
      onRefresh={refetchAll}
      contentStyle={{ paddingBottom: clearance }}
    >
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
                style={[styles.range, { backgroundColor: selected ? t.accent : t.surfaceMuted }]}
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

      <RecentLedger
        title="Recent earnings"
        query={recent}
        onSeeMore={() => router.push('/earnings-history')}
        emptyText="No earnings yet. Approved recordings earn Dial."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  ranges: { flexDirection: 'row', gap: space.xs },
  range: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm },
  total: { fontSize: 26, fontWeight: '900' },
});

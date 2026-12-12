import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { BarChart } from '@/components/BarChart';
import { useLauncherClearance } from '@/components/launcher';
import { LedgerRow } from '@/components/LedgerRow';
import { Body, Card, ErrorBanner } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDl } from '@/lib/format';
import { useDashboard, useEarnings, useEarningsChart } from '@/lib/queries';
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
  const chart = useEarningsChart(range);
  const history = useEarnings();

  useFocusEffect(
    useCallback(() => {
      void dashboard.refetch();
      void chart.refetch();
      void history.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
    }, []),
  );

  const d = dashboard.data;
  const buckets = (chart.data?.buckets ?? []).map((b) => ({
    label: b.label,
    amount: Number(b.amount) || 0,
  }));
  const rangeTotal = buckets.reduce((sum, b) => sum + b.amount, 0);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];
  const error = dashboard.error ?? chart.error ?? history.error;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: clearance }]}
        refreshControl={
          <RefreshControl
            refreshing={history.isRefetching && !history.isFetchingNextPage}
            onRefresh={() => {
              void dashboard.refetch();
              void chart.refetch();
              void history.refetch();
            }}
            tintColor={t.accent}
            colors={[t.accent]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.sm }}>
            <AppHeader title="Earnings" />
            {error ? <ErrorBanner message={errorMessage(error)} /> : null}

            {d ? (
              <View style={styles.summary}>
                <Summary label="Training" value={formatDl(d.trainingEarningsTokens, 0)} />
                <Summary label="Referrals" value={formatDl(d.referralEarningsTokens, 0)} />
                <Summary label="All time" value={formatDl(d.totalTokensSinceJoin, 0)} />
              </View>
            ) : null}

            <Card>
              <View style={styles.ranges}>
                {RANGES.map((r) => {
                  const selected = r.key === range;
                  return (
                    <Pressable
                      key={r.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setRange(r.key)}
                      style={[
                        styles.range,
                        { backgroundColor: selected ? t.accent : t.surfaceMuted },
                      ]}
                    >
                      <Text style={{ color: selected ? t.onAccent : t.ink, fontWeight: '800' }}>
                        {r.label}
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

            <Text style={[styles.h2, { color: t.ink }]}>History</Text>
          </View>
        }
        ListEmptyComponent={
          history.isLoading ? (
            <ActivityIndicator color={t.accent} />
          ) : (
            <Body muted>No earnings yet. Approved recordings earn Dial.</Body>
          )
        }
        ListFooterComponent={
          history.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : undefined
        }
        renderItem={({ item }) => <LedgerRow item={item} />}
      />
    </SafeAreaView>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={[styles.summaryCell, { backgroundColor: t.surface, borderColor: t.line }]}>
      <Text style={[styles.summaryValue, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm },
  h2: { fontSize: 18, fontWeight: '900' },
  summary: { flexDirection: 'row', gap: space.sm },
  summaryCell: { flex: 1, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
  summaryValue: { fontSize: 18, fontWeight: '900' },
  ranges: { flexDirection: 'row', gap: space.xs },
  range: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm },
  total: { fontSize: 26, fontWeight: '900' },
});

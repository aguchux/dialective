import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AppHeader } from '@/components/AppHeader';
import { BarChart } from '@/components/BarChart';
import { Line, Metric, MetricGrid, num, pct } from '@/components/Metric';
import { Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { useLauncherClearance } from '@/components/launcher';
import { LicenceNudge } from '@/features/licence/LicenceNudge';
import { WithdrawChip } from '@/features/wallet/WithdrawChip';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { useDashboard, useEarningsChart, useInReviewCount, useReport } from '@/lib/queries';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const { user, refreshUser } = useAuth();
  const dashboard = useDashboard();
  const report = useReport();
  const inReview = useInReviewCount();
  const chart = useEarningsChart('week');

  const refetchAll = useCallback(() => {
    void dashboard.refetch();
    void report.refetch();
    void inReview.refetch();
    void chart.refetch();
    void refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, []);

  // Balance and counts change after every training session.
  useFocusEffect(refetchAll);

  const d = dashboard.data;
  const r = report.data?.totals;
  const taskCost = num(d?.taskTokenCost);
  const thisMonth = d?.monthlyEarnings?.at(-1)?.amount;
  const weekRecordings = (report.data?.daily ?? [])
    .slice(-7)
    .reduce((sum, day) => sum + day.recordings, 0);
  const buckets = (chart.data?.buckets ?? []).map((b) => ({
    label: b.label,
    amount: num(b.amount),
  }));
  const error = dashboard.error ?? report.error;

  return (
    <Screen
      refreshing={dashboard.isRefetching || report.isRefetching}
      onRefresh={refetchAll}
      contentStyle={{ paddingBottom: clearance }}
    >
      <AppHeader
        subtitle={`Welcome back${user?.firstName ? `, ${user.firstName}` : ''}`}
        title="Dashboard"
      />

      {user?.onAuditHold ? (
        <ErrorBanner message="Your account is under review, so training is paused. We'll notify you when it's cleared." />
      ) : null}
      {error ? <ErrorBanner message={errorMessage(error)} /> : null}
      <LicenceNudge />

      <Card style={{ backgroundColor: t.accent, borderColor: t.accent }}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardLabel, { color: t.onAccent }]}>Dial balance</Text>
          <WithdrawChip />
        </View>
        <Text style={[styles.balance, { color: t.onAccent }]}>{d ? formatDl(d.balance) : '—'}</Text>
        {d?.localCurrency && d.balanceInLocalCurrency ? (
          <Text style={[styles.cardSub, { color: t.onAccent }]}>
            ≈ {formatMoney(d.balanceInLocalCurrency, d.localCurrency.code)}
          </Text>
        ) : null}
        <Button
          label="Start training"
          variant="secondary"
          onPress={() => router.push('/start-training')}
          disabled={user?.onAuditHold}
          icon={<Ionicons name="mic" size={18} color={t.ink} />}
        />
        {taskCost > 0 ? (
          <Text style={[styles.cardSub, { color: t.onAccent }]}>
            Each task stakes {formatDl(taskCost)}.
          </Text>
        ) : null}
      </Card>

      <MetricGrid>
        <Metric
          icon="checkmark-done"
          label="Tasks"
          value={d ? String(d.completedTasksForWithdrawal) : '—'}
          sub={inReview.data !== undefined ? `${inReview.data} in review · completed` : 'completed'}
          onPress={() => router.navigate({ pathname: '/recordings', params: { filter: 'review' } })}
        />
        <Metric
          icon="logo-bitcoin"
          label="Tokens"
          value={d ? formatDl(d.balance, 0) : '—'}
          sub={d && num(d.lockedBalance) > 0 ? `${formatDl(d.lockedBalance, 0)} held` : 'available'}
          onPress={() => router.push('/tokens')}
        />
        <Metric
          icon="trending-up"
          label="Earnings"
          value={d ? formatDl(d.trainingEarningsTokens, 0) : '—'}
          sub={thisMonth !== undefined ? `${formatDl(thisMonth, 0)} this month` : 'from training'}
          onPress={() => router.navigate('/earnings')}
        />
        <Metric
          icon="mic"
          label="Training"
          value={r ? String(r.recordings) : '—'}
          sub={report.data ? `${weekRecordings} in the last 7 days` : 'recordings'}
          onPress={() => router.navigate('/training')}
        />
        <Metric
          icon="ribbon"
          label="Scores"
          value={r ? pct(r.avgCompositeScore ?? r.avgScore) : '—'}
          sub={r ? `average of ${r.scoredRecordings} scored` : 'average'}
          onPress={() => router.push('/scores')}
        />
        <Metric
          icon="wallet"
          label="Wallet"
          value={d ? formatDl(d.withdrawableBalanceTokens, 0) : '—'}
          sub={d ? `withdrawable · ${formatDl(d.paidOutTokens, 0)} paid out` : 'withdrawable'}
          onPress={() => router.navigate('/wallet')}
        />
      </MetricGrid>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.h2, { color: t.ink }]}>Earnings this week</Text>
          <Pressable onPress={() => router.navigate('/earnings')} hitSlop={8}>
            <Text style={{ color: t.accent, fontWeight: '800' }}>See all</Text>
          </Pressable>
        </View>
        {buckets.length ? (
          <BarChart buckets={buckets} />
        ) : (
          <Body muted>{chart.isLoading ? 'Loading…' : 'No earnings yet this week.'}</Body>
        )}
      </Card>

      {r ? (
        <Card>
          <Text style={[styles.h2, { color: t.ink }]}>Since you joined</Text>
          <Line label="Recordings submitted" value={String(r.recordings)} />
          <Line label="Recordings scored" value={String(r.scoredRecordings)} />
          <Line label="Average score" value={pct(r.avgScore)} />
          <Line label="Training earnings" value={formatDl(r.trainingEarningsTokens)} />
          <Line label="Referral earnings" value={formatDl(r.referralEarningsTokens)} />
          <Line label="Total earned" value={formatDl(r.totalEarningsTokens)} />
        </Card>
      ) : null}

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Tips for approved recordings</Text>
        <Body muted>• Record somewhere quiet, with no other voices.</Body>
        <Body muted>• Hold the phone about a hand’s width from your mouth.</Body>
        <Body muted>• Speak naturally, in your own dialect, and stop when you’re done.</Body>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 18, fontWeight: '900' },
  cardLabel: { fontSize: 14, fontWeight: '700', opacity: 0.85 },
  balance: { fontSize: 34, fontWeight: '900' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardSub: { fontSize: 14, fontWeight: '600', opacity: 0.9 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

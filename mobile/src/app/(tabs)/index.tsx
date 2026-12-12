import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, router } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { useDashboard } from '@/lib/queries';
import { space, useTheme } from '@/theme';

export default function HomeScreen() {
  const t = useTheme();
  const { user, refreshUser } = useAuth();
  const dashboard = useDashboard();
  const { refetch } = dashboard;

  // Balance and pending counts change after every training session.
  useFocusEffect(
    useCallback(() => {
      void refetch();
      void refreshUser();
    }, [refetch, refreshUser]),
  );

  const d = dashboard.data;
  const taskCost = Number(d?.taskTokenCost ?? 0);

  return (
    <Screen
      refreshing={dashboard.isRefetching}
      onRefresh={() => {
        void dashboard.refetch();
        void refreshUser();
      }}
    >
      <View style={{ gap: space.xs }}>
        <Body muted>Welcome back{user?.firstName ? `, ${user.firstName}` : ''}</Body>
        <Text style={[styles.h1, { color: t.ink }]}>Ready to record?</Text>
      </View>

      {user?.onAuditHold ? (
        <ErrorBanner message="Your account is under review, so training is paused. We'll notify you when it's cleared." />
      ) : null}
      {dashboard.isError ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}

      <Card style={{ backgroundColor: t.accent, borderColor: t.accent }}>
        <Text style={[styles.cardLabel, { color: t.onAccent }]}>Dial balance</Text>
        <Text style={[styles.balance, { color: t.onAccent }]}>
          {d ? formatDl(d.balance) : user?.walletBalance ? formatDl(user.walletBalance) : '—'}
        </Text>
        {d?.localCurrency && d.balanceInLocalCurrency ? (
          <Text style={[styles.cardSub, { color: t.onAccent }]}>
            ≈ {formatMoney(d.balanceInLocalCurrency, d.localCurrency.code)}
          </Text>
        ) : null}
      </Card>

      <View style={styles.statsRow}>
        <Stat label="Recordings" value={String(user?.wordRecordingsCount ?? 0)} />
        <Stat label="Awaiting score" value={String(user?.pendingScoringCount ?? 0)} />
        <Stat label="Earned" value={d ? formatDl(d.trainingEarningsTokens, 0) : '—'} />
      </View>

      <Card>
        <View style={styles.row}>
          <Ionicons name="mic-circle" size={40} color={t.accent} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.h2, { color: t.ink }]}>Word training</Text>
            <Body muted>
              Say each word or sentence in your dialect. Approved recordings earn Dial.
              {taskCost > 0 ? ` Each task costs ${formatDl(taskCost)}.` : ''}
            </Body>
          </View>
        </View>
        <Button
          label="Start training"
          onPress={() => router.push('/train')}
          disabled={user?.onAuditHold}
          icon={<Ionicons name="play" size={18} color={t.onAccent} />}
        />
      </Card>

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Tips for approved recordings</Text>
        <Body muted>• Record somewhere quiet, with no other voices.</Body>
        <Body muted>• Hold the phone about a hand’s width from your mouth.</Body>
        <Body muted>• Speak naturally, in your own dialect, and stop when you’re done.</Body>
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: t.surface, borderColor: t.line }]}>
      <Text style={[styles.statValue, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: t.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 28, fontWeight: '900' },
  h2: { fontSize: 18, fontWeight: '900' },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  cardLabel: { fontSize: 14, fontWeight: '700', opacity: 0.85 },
  balance: { fontSize: 34, fontWeight: '900' },
  cardSub: { fontSize: 15, fontWeight: '600', opacity: 0.9 },
  statsRow: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, borderWidth: 1, borderRadius: 12, padding: space.md, gap: 2 },
  statValue: { fontSize: 20, fontWeight: '900' },
  statLabel: { fontSize: 12, fontWeight: '700' },
});

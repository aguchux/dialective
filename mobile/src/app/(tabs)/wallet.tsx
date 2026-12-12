import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { LedgerRow } from '@/components/LedgerRow';
import { useLauncherClearance } from '@/components/launcher';
import { Body, Button, Card, ErrorBanner } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney } from '@/lib/format';
import { openWeb } from '@/lib/links';
import { useDashboard, useWalletActivity } from '@/lib/queries';
import { space, useTheme } from '@/theme';

/**
 * Read-only wallet. Every fund-moving action (deposits, withdrawals, payout
 * accounts) stays on the web app, which carries the OTP, KYC gate and
 * provider redirects those flows require. Markets and P2P are not in the
 * mobile app at all.
 */
export default function WalletScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const dashboard = useDashboard();
  const activity = useWalletActivity();

  useFocusEffect(
    useCallback(() => {
      void dashboard.refetch();
      void activity.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
    }, []),
  );

  const d = dashboard.data;
  const items = activity.data?.pages.flatMap((p) => p.items) ?? [];
  const error = dashboard.error ?? activity.error;
  const minTasks = d?.minCompletedTasksForWithdrawal ?? 0;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: clearance }]}
        refreshControl={
          <RefreshControl
            refreshing={
              dashboard.isRefetching || (activity.isRefetching && !activity.isFetchingNextPage)
            }
            onRefresh={() => {
              void dashboard.refetch();
              void activity.refetch();
            }}
            tintColor={t.accent}
            colors={[t.accent]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (activity.hasNextPage && !activity.isFetchingNextPage) void activity.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.sm }}>
            <AppHeader title="Wallet" />
            {error ? <ErrorBanner message={errorMessage(error)} /> : null}

            <Card>
              <Body muted>Available balance</Body>
              <Text style={[styles.balance, { color: t.ink }]}>
                {d ? formatDl(d.balance) : '—'}
              </Text>
              {d?.localCurrency && d.balanceInLocalCurrency ? (
                <Body muted>≈ {formatMoney(d.balanceInLocalCurrency, d.localCurrency.code)}</Body>
              ) : null}
              {d && Number(d.lockedBalance) > 0 ? (
                <Body muted>{formatDl(d.lockedBalance)} held for tasks in progress</Body>
              ) : null}
            </Card>

            {d ? (
              <Card>
                <Line label="Withdrawable now" value={formatDl(d.withdrawableBalanceTokens)} />
                <Line label="Training earnings" value={formatDl(d.trainingEarningsTokens)} />
                <Line label="Referral earnings" value={formatDl(d.referralEarningsTokens)} />
                <Line label="Total since joining" value={formatDl(d.totalTokensSinceJoin)} />
                <Line label="Paid out" value={formatDl(d.paidOutTokens)} />
                {Number(d.pendingPayoutTokens) > 0 ? (
                  <Line label="Payout pending" value={formatDl(d.pendingPayoutTokens)} />
                ) : null}
                <Line label="Minimum withdrawal" value={formatDl(d.minWithdrawalTokens)} />
                {minTasks > 0 ? (
                  <Line
                    label="Completed tasks"
                    value={`${d.completedTasksForWithdrawal} / ${minTasks}`}
                  />
                ) : null}
              </Card>
            ) : null}

            <Card>
              <Text style={[styles.h2, { color: t.ink }]}>Fund or cash out</Text>
              <Body muted>
                Top-ups, withdrawals and payout accounts open securely on the Dialect Library
                website.
              </Body>
              <Button
                label="Open wallet on the web"
                onPress={() => void openWeb('/dashboard?view=tokens')}
              />
              <Button
                label="Payout accounts"
                variant="secondary"
                onPress={() => void openWeb('/dashboard/payout-accounts')}
              />
            </Card>

            <Text style={[styles.h2, { color: t.ink }]}>Activity</Text>
          </View>
        }
        ListEmptyComponent={
          activity.isLoading ? (
            <ActivityIndicator color={t.accent} />
          ) : (
            <Body muted>No activity yet.</Body>
          )
        }
        ListFooterComponent={
          activity.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : undefined
        }
        renderItem={({ item }) => <LedgerRow item={item} />}
      />
    </SafeAreaView>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={styles.line}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{label}</Text>
      <Text style={{ color: t.ink, fontSize: 15, fontWeight: '800' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm },
  h2: { fontSize: 18, fontWeight: '900' },
  balance: { fontSize: 32, fontWeight: '900' },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});

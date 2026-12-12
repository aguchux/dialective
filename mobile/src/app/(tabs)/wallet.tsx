import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDl, formatMoney, humanizeEnum } from '@/lib/format';
import { openWeb } from '@/lib/links';
import { useDashboard } from '@/lib/queries';
import { space, useTheme } from '@/theme';

/**
 * Read-only wallet view. Every fund-moving action (deposits, withdrawals,
 * payout accounts, P2P) stays on the web app for now -- it already carries
 * the OTP, KYC gate and provider redirects those flows require, and
 * duplicating financial flows in a second client is exactly the kind of
 * change AGENTS.md asks to treat as a live-system risk.
 */
export default function WalletScreen() {
  const t = useTheme();
  const dashboard = useDashboard();
  const { refetch } = dashboard;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  const d = dashboard.data;

  return (
    <Screen refreshing={dashboard.isRefetching} onRefresh={() => void dashboard.refetch()}>
      <Text style={[styles.h1, { color: t.ink }]}>Wallet</Text>
      {dashboard.isError ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}

      <Card>
        <Body muted>Available balance</Body>
        <Text style={[styles.balance, { color: t.ink }]}>{d ? formatDl(d.balance) : '—'}</Text>
        {d?.localCurrency && d.balanceInLocalCurrency ? (
          <Body muted>≈ {formatMoney(d.balanceInLocalCurrency, d.localCurrency.code)}</Body>
        ) : null}
        {d && Number(d.lockedBalance) > 0 ? (
          <Body muted>{formatDl(d.lockedBalance)} locked in escrow</Body>
        ) : null}
      </Card>

      {d ? (
        <Card>
          <Line label="Training earnings" value={formatDl(d.trainingEarningsTokens)} />
          <Line label="Referral earnings" value={formatDl(d.referralEarningsTokens)} />
          <Line label="Total since joining" value={formatDl(d.totalTokensSinceJoin)} />
          <Line label="Paid out" value={formatDl(d.paidOutTokens)} />
          {Number(d.pendingPayoutTokens) > 0 ? (
            <Line label="Payout pending" value={formatDl(d.pendingPayoutTokens)} />
          ) : null}
          <Line label="Withdrawable now" value={formatDl(d.withdrawableBalanceTokens)} />
        </Card>
      ) : null}

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Fund or cash out</Text>
        <Body muted>
          Top-ups, withdrawals and payout accounts open securely on the Dialect Library website.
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

      <Text style={[styles.h2, { color: t.ink }]}>Recent activity</Text>
      {d && d.recentActivity.length === 0 ? <Body muted>No activity yet.</Body> : null}
      {d?.recentActivity.map((entry) => {
        const amount = Number(entry.amount);
        return (
          <View
            key={entry.id}
            style={[styles.activity, { borderColor: t.line, backgroundColor: t.surface }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.activityType, { color: t.ink }]}>
                {humanizeEnum(entry.type)}
              </Text>
              <Text style={{ color: t.muted, fontSize: 13 }}>{formatDate(entry.createdAt)}</Text>
            </View>
            <Text style={[styles.activityAmount, { color: amount >= 0 ? t.success : t.danger }]}>
              {amount >= 0 ? '+' : ''}
              {formatDl(amount)}
            </Text>
          </View>
        );
      })}
    </Screen>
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
  h1: { fontSize: 28, fontWeight: '900' },
  h2: { fontSize: 18, fontWeight: '900' },
  balance: { fontSize: 32, fontWeight: '900' },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: space.md,
    gap: space.md,
  },
  activityType: { fontSize: 15, fontWeight: '800' },
  activityAmount: { fontSize: 15, fontWeight: '900' },
});

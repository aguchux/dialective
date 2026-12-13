import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AppHeader } from '@/components/AppHeader';
import { Line } from '@/components/Metric';
import { useLauncherClearance } from '@/components/launcher';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { RecentLedger } from '@/features/wallet/RecentLedger';
import { WithdrawChip } from '@/features/wallet/WithdrawChip';
import { errorMessage } from '@/lib/errors';
import { formatDl, formatMoney, humanizeEnum } from '@/lib/format';
import { openWeb } from '@/lib/links';
import { useDashboard, usePayoutAccounts, useWalletActivity } from '@/lib/queries';
import { radius, space, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Balances, payout accounts and identity verification. Withdrawals happen
 * here (the Withdraw button on the balance card opens /withdraw; the team
 * pays each one). Top-ups still open the web app, which carries the
 * provider redirects. Markets and P2P are not in the mobile app at all.
 */
export default function WalletScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const { user, refreshUser } = useAuth();
  const dashboard = useDashboard();
  const payouts = usePayoutAccounts();
  const activity = useWalletActivity();

  const refetchAll = useCallback(() => {
    void dashboard.refetch();
    void payouts.refetch();
    void activity.refetch();
    void refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, []);
  useFocusEffect(refetchAll);

  const d = dashboard.data;
  const minTasks = d?.minCompletedTasksForWithdrawal ?? 0;
  const accounts = payouts.data ?? [];
  const kyc = user?.kycStatus ?? 'NOT_STARTED';

  return (
    <Screen
      refreshing={dashboard.isRefetching}
      onRefresh={refetchAll}
      contentStyle={{ paddingBottom: clearance }}
    >
      <AppHeader title="Wallet" />
      {dashboard.error ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}

      <Card style={{ backgroundColor: t.accent, borderColor: t.accent }}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardLabel, { color: t.onAccent }]}>Available balance</Text>
          <WithdrawChip />
        </View>
        <Text style={[styles.balance, { color: t.onAccent }]}>{d ? formatDl(d.balance) : '—'}</Text>
        {d?.localCurrency && d.balanceInLocalCurrency ? (
          <Text style={[styles.cardSub, { color: t.onAccent }]}>
            ≈ {formatMoney(d.balanceInLocalCurrency, d.localCurrency.code)}
          </Text>
        ) : null}
        {d && Number(d.lockedBalance) > 0 ? (
          <Text style={[styles.cardSub, { color: t.onAccent }]}>
            {formatDl(d.lockedBalance)} held for tasks in review
          </Text>
        ) : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <Action
          icon="stats-chart"
          title="Tokens & transactions"
          text="Token metrics and every transaction"
          href="/tokens"
        />
        <Action
          icon="card"
          title="Payout accounts"
          text={
            accounts.length
              ? `${accounts.length} saved · default ${describeDefault(accounts)}`
              : 'Add a bank, mobile money or USDT wallet'
          }
          href="/payout-accounts"
        />
        <Action
          icon="finger-print"
          title="Identity verification"
          text={kyc === 'APPROVED' ? 'You are verified' : 'Needed for larger withdrawals'}
          href="/verify-identity"
          badge={humanizeEnum(kyc)}
          tone={kyc === 'APPROVED' ? 'good' : kyc === 'DECLINED' ? 'bad' : 'warn'}
        />
      </View>

      {d ? (
        <Card>
          <Line label="Withdrawable now" value={formatDl(d.withdrawableBalanceTokens)} />
          <Line label="Minimum withdrawal" value={formatDl(d.minWithdrawalTokens)} />
          {minTasks > 0 ? (
            <Line
              label="Completed tasks"
              value={`${d.completedTasksForWithdrawal} / ${minTasks}`}
            />
          ) : null}
          <Line label="Paid out" value={formatDl(d.paidOutTokens)} />
          {Number(d.pendingPayoutTokens) > 0 ? (
            <Line label="Payout pending" value={formatDl(d.pendingPayoutTokens)} />
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Top up</Text>
        <Body muted>Top-ups open securely on the Dialect Library website.</Body>
        <Button
          variant="secondary"
          label="Top up on the web"
          onPress={() => void openWeb('/dashboard?view=tokens')}
        />
      </Card>

      <RecentLedger
        title="Recent activity"
        query={activity}
        onSeeMore={() => router.push('/transactions')}
        emptyText="No activity yet."
      />
    </Screen>
  );
}

function describeDefault(accounts: { isDefault: boolean; type: string }[]) {
  const def = accounts.find((a) => a.isDefault) ?? accounts[0];
  return humanizeEnum(def.type).toLowerCase();
}

function Action({
  icon,
  title,
  text,
  href,
  badge,
  tone,
}: {
  icon: IconName;
  title: string;
  text: string;
  href: Href;
  badge?: string;
  tone?: 'good' | 'warn' | 'bad';
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: t.surface, borderColor: t.line, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.actionIcon, { backgroundColor: t.accentSoft }]}>
        <Ionicons name={icon} size={20} color={t.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.ink, fontSize: 16, fontWeight: '800' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={1}>
          {text}
        </Text>
      </View>
      {badge ? <Badge label={badge} tone={tone} /> : null}
      <Ionicons name="chevron-forward" size={18} color={t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 18, fontWeight: '900' },
  cardLabel: { fontSize: 14, fontWeight: '700', opacity: 0.85 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  balance: { fontSize: 32, fontWeight: '900' },
  cardSub: { fontSize: 14, fontWeight: '600', opacity: 0.9 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

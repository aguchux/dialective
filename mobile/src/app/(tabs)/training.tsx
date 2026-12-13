import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { AppHeader } from '@/components/AppHeader';
import { Metric, MetricGrid, pct } from '@/components/Metric';
import { useLauncherClearance } from '@/components/launcher';
import { Button, ErrorBanner, Screen } from '@/components/ui';
import { LicenceNudge } from '@/features/licence/LicenceNudge';
import { RecentRecordings, usePreviewPlayer } from '@/features/recordings/RecentRecordings';
import { errorMessage } from '@/lib/errors';
import { formatDl } from '@/lib/format';
import {
  useDashboard,
  useInReviewCount,
  useMyConversations,
  useMyRecordings,
  usePublicSettings,
  useReport,
  useRecordingCount,
} from '@/lib/queries';
import { useTheme } from '@/theme';

/**
 * Trainings: how your training is going (metrics) and your newest
 * submissions, each list ending in "See more" to the full searchable,
 * downloadable Recordings list. Starting a task is its own screen
 * (Start training).
 */
export default function TrainingsScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const { user } = useAuth();
  const settings = usePublicSettings();
  const dashboard = useDashboard();
  const report = useReport();
  const inReview = useInReviewCount();
  const rejected = useRecordingCount('rejected');
  const conversationsOn = !!settings.data?.domainConversationTaskEnabled;
  const words = useMyRecordings('', 'all');
  const conversations = useMyConversations('', 'all', conversationsOn);
  const player = usePreviewPlayer();

  const refetchAll = useCallback(() => {
    void dashboard.refetch();
    void report.refetch();
    void inReview.refetch();
    void rejected.refetch();
    void words.refetch();
    if (conversationsOn) void conversations.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, [conversationsOn]);

  useFocusEffect(refetchAll);

  const d = dashboard.data;
  const r = report.data?.totals;
  const held = user?.onAuditHold;
  const weekRecordings = (report.data?.daily ?? [])
    .slice(-7)
    .reduce((sum, day) => sum + day.recordings, 0);
  const scored = r?.scoredRecordings ?? 0;
  const approval =
    r && rejected.data !== undefined && scored + rejected.data > 0
      ? `${((scored / (scored + rejected.data)) * 100).toFixed(0)}%`
      : '—';

  return (
    <Screen
      refreshing={dashboard.isRefetching || words.isRefetching}
      onRefresh={refetchAll}
      contentStyle={{ paddingBottom: clearance }}
    >
      <AppHeader title="Trainings" subtitle="Your training at a glance" />
      {held ? (
        <ErrorBanner message="Your account is under review, so training is paused. We'll notify you when it's cleared." />
      ) : null}
      {dashboard.error ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}
      <LicenceNudge />

      <Button
        label="Start training"
        onPress={() => router.push('/start-training')}
        disabled={held}
        icon={<Ionicons name="mic" size={18} color={t.onAccent} />}
      />

      <MetricGrid>
        <Metric
          icon="mic"
          label="This week"
          value={report.data ? String(weekRecordings) : '—'}
          sub={r ? `${r.recordings} recordings in total` : 'recordings'}
          onPress={() => router.navigate({ pathname: '/recordings', params: { filter: 'all' } })}
        />
        <Metric
          icon="hourglass"
          label="In review"
          value={inReview.data !== undefined ? String(inReview.data) : '—'}
          sub={d ? `${formatDl(d.lockedBalance, 0)} staked` : 'waiting for a score'}
          onPress={() => router.navigate({ pathname: '/recordings', params: { filter: 'review' } })}
        />
        <Metric
          icon="ribbon"
          label="Average score"
          value={r ? pct(r.avgCompositeScore ?? r.avgScore) : '—'}
          sub={r ? `${r.scoredRecordings} scored` : 'composite'}
          onPress={() => router.push('/scores')}
        />
        <Metric
          icon="checkmark-circle"
          label="Approval rate"
          value={approval}
          sub={rejected.data !== undefined ? `${rejected.data} rejected or expired` : ' '}
          onPress={() =>
            router.navigate({ pathname: '/recordings', params: { filter: 'rejected' } })
          }
        />
        <Metric
          icon="trending-up"
          label="Training earned"
          value={d ? formatDl(d.trainingEarningsTokens, 0) : '—'}
          sub="paid for scored recordings"
          onPress={() => router.navigate('/earnings')}
        />
        <Metric
          icon="wallet"
          label="Balance"
          value={d ? formatDl(d.balance, 0) : '—'}
          sub={d ? `${formatDl(d.taskTokenCost)} per task` : 'available'}
          onPress={() => router.push('/tokens')}
        />
      </MetricGrid>

      <RecentRecordings
        title="Recent recordings"
        query={words}
        player={player}
        onSeeMore={() =>
          router.navigate({ pathname: '/recordings', params: { kind: 'words', filter: 'all' } })
        }
        emptyText="No recordings yet. Tap Start training to record your first."
      />

      {conversationsOn ? (
        <RecentRecordings
          title="Recent conversations"
          query={conversations}
          player={player}
          onSeeMore={() =>
            router.navigate({
              pathname: '/recordings',
              params: { kind: 'conversations', filter: 'all' },
            })
          }
          emptyText="No conversations yet."
        />
      ) : null}
    </Screen>
  );
}

import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Text } from 'react-native';

import { Metric, MetricGrid, num, pct } from '@/components/Metric';
import { SubHeader } from '@/components/SubHeader';
import { Body, Card, Screen } from '@/components/ui';
import { RecentRecordings, usePreviewPlayer } from '@/features/recordings/RecentRecordings';
import { formatDl } from '@/lib/format';
import {
  useDashboard,
  useMyConversations,
  useMyRecordings,
  usePublicSettings,
  useRecordingCount,
  useReport,
} from '@/lib/queries';
import { useTheme } from '@/theme';

/**
 * Score metrics since joining and the newest scored recordings; See more
 * opens the full scored list (search, download, infinite scroll). A score is the composite (quality, consensus and the other
 * weighted checks) where the api has one, otherwise the plain score.
 */
export default function ScoresScreen() {
  const t = useTheme();
  const settings = usePublicSettings();
  const report = useReport();
  const dashboard = useDashboard();
  const rejected = useRecordingCount('rejected');
  const inReview = useRecordingCount('review');
  const conversationsOn = !!settings.data?.domainConversationTaskEnabled;
  const words = useMyRecordings('', 'scored');
  const conversations = useMyConversations('', 'scored', conversationsOn);
  const player = usePreviewPlayer();

  const refetchAll = useCallback(() => {
    void report.refetch();
    void dashboard.refetch();
    void rejected.refetch();
    void inReview.refetch();
    void words.refetch();
    if (conversationsOn) void conversations.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, [conversationsOn]);
  useFocusEffect(refetchAll);
  const seeScored = (kind: 'words' | 'conversations') => () =>
    router.navigate({ pathname: '/recordings', params: { kind, filter: 'scored' } });

  const r = report.data?.totals;
  const scored = r?.scoredRecordings ?? 0;
  const approval =
    r && rejected.data !== undefined && scored + rejected.data > 0
      ? `${((scored / (scored + rejected.data)) * 100).toFixed(0)}%`
      : '—';

  return (
    <Screen refreshing={report.isRefetching || words.isRefetching} onRefresh={refetchAll}>
      <SubHeader title="Scores" />
      <MetricGrid>
        <Metric
          icon="ribbon"
          label="Average score"
          value={r ? pct(r.avgCompositeScore ?? r.avgScore) : '—'}
          sub={r ? `across ${scored} scored` : 'composite'}
        />
        <Metric
          icon="checkmark-circle"
          label="Approval rate"
          value={approval}
          sub={rejected.data !== undefined ? `${rejected.data} rejected or expired` : ' '}
        />
        <Metric
          icon="hourglass"
          label="In review"
          value={inReview.data !== undefined ? String(inReview.data) : '—'}
          sub={
            dashboard.data
              ? `scored within ${dashboard.data.scoringSlaMinutes} min`
              : 'waiting for a score'
          }
        />
        <Metric
          icon="trending-up"
          label="Training earned"
          value={dashboard.data ? formatDl(dashboard.data.trainingEarningsTokens, 0) : '—'}
          sub="paid for scored recordings"
        />
      </MetricGrid>
      {r && r.avgScore !== null && r.avgCompositeScore !== null ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>How scores work</Text>
          <Body muted>
            Your plain match score averages {pct(r.avgScore)} and your composite averages{' '}
            {pct(r.avgCompositeScore)}. The composite blends peer agreement with audio quality,
            noise and liveness, and decides the payout above your stake.
          </Body>
          {num(r.avgCompositeScore) < 50 ? (
            <Body muted>
              Tip: record somewhere quiet and speak clearly — noise lowers the composite most.
            </Body>
          ) : null}
        </Card>
      ) : null}
      <RecentRecordings
        title="Recently scored"
        query={words}
        player={player}
        onSeeMore={seeScored('words')}
        emptyText="No scored recordings yet. Keep training!"
      />
      {conversationsOn ? (
        <RecentRecordings
          title="Recently scored conversations"
          query={conversations}
          player={player}
          onSeeMore={seeScored('conversations')}
          emptyText="No scored conversations yet."
        />
      ) : null}
    </Screen>
  );
}

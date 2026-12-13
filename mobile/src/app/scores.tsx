import { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DownloadButton } from '@/components/DownloadButton';
import { Chips, SearchBar } from '@/components/ListControls';
import { Metric, MetricGrid, num, pct } from '@/components/Metric';
import { SubHeader } from '@/components/SubHeader';
import { Body, Card } from '@/components/ui';
import { RecordingList, recordingDownload } from '@/features/recordings/RecordingList';
import { formatDl } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import {
  useDashboard,
  useMyConversations,
  useMyRecordings,
  usePublicSettings,
  useRecordingCount,
  useReport,
} from '@/lib/queries';
import { space, useTheme } from '@/theme';

type Kind = 'words' | 'conversations';

/**
 * Score metrics since joining, then every scored recording with its score
 * and payout. A score is the composite (quality, consensus and the other
 * weighted checks) where the api has one, otherwise the plain score.
 */
export default function ScoresScreen() {
  const t = useTheme();
  const settings = usePublicSettings();
  const report = useReport();
  const dashboard = useDashboard();
  const rejected = useRecordingCount('rejected');
  const inReview = useRecordingCount('review');
  const [kind, setKind] = useState<Kind>('words');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 350);
  const words = useMyRecordings(q, 'scored', kind === 'words');
  const conversations = useMyConversations(q, 'scored', kind === 'conversations');
  const query = kind === 'words' ? words : conversations;

  const r = report.data?.totals;
  const scored = r?.scoredRecordings ?? 0;
  const approval =
    r && rejected.data !== undefined && scored + rejected.data > 0
      ? `${((scored / (scored + rejected.data)) * 100).toFixed(0)}%`
      : '—';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <RecordingList
        query={query}
        bottomInset={space.xxl}
        emptyText={
          q ? `No scored recordings match “${q}”.` : 'No scored recordings yet. Keep training!'
        }
        header={
          <View style={{ gap: space.md }}>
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
                <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>
                  How scores work
                </Text>
                <Body muted>
                  Your plain match score averages {pct(r.avgScore)} and your composite averages{' '}
                  {pct(r.avgCompositeScore)}. The composite blends peer agreement with audio
                  quality, noise and liveness, and decides the payout above your stake.
                </Body>
                {num(r.avgCompositeScore) < 50 ? (
                  <Body muted>
                    Tip: record somewhere quiet and speak clearly — noise lowers the composite most.
                  </Body>
                ) : null}
              </Card>
            ) : null}
            {settings.data?.domainConversationTaskEnabled ? (
              <Chips
                options={[
                  { key: 'words', label: 'Words & sentences' },
                  { key: 'conversations', label: 'Conversations' },
                ]}
                value={kind}
                onChange={setKind}
              />
            ) : null}
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search scored recordings"
              trailing={<DownloadButton spec={recordingDownload(kind, q, 'scored')} />}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}

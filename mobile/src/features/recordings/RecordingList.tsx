import Ionicons from '@expo/vector-icons/Ionicons';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { DownloadSpec } from '../../components/DownloadButton';
import { Badge, Body, ErrorBanner } from '../../components/ui';
import { errorMessage } from '../../lib/errors';
import { formatDate, formatDl, humanizeEnum } from '../../lib/format';
import {
  EXPORT_PAGE_SIZE,
  fetchConversationsPage,
  fetchRecordingsPage,
  type RecordingFilter,
} from '../../lib/queries';
import type { SubmissionsPage, SubmissionStatus, TrainerSubmissionSummary } from '../../lib/types';
import { radius, space, useTheme } from '../../theme';

const STATUS_TONE: Record<SubmissionStatus, 'neutral' | 'good' | 'warn' | 'bad' | 'accent'> = {
  PENDING: 'warn',
  TRANSCRIBED: 'accent',
  SCORED: 'good',
  SETTLED: 'good',
  REJECTED: 'bad',
  EXPIRED: 'neutral',
};

/** Audio URLs are presigned for 15 minutes; refetch the list before they lapse. */
const URL_FRESH_MS = 13 * 60 * 1000;

/** Whether a list fetched at `updatedAt` may hold expired audio URLs. Called from handlers only. */
function urlsMayHaveExpired(updatedAt: number) {
  return Date.now() - updatedAt > URL_FRESH_MS;
}

type RecordingsQuery = UseInfiniteQueryResult<InfiniteData<SubmissionsPage>>;

/** CSV download of the recordings list, with the same kind, search and filter. */
export function recordingDownload(
  kind: 'words' | 'conversations',
  q: string,
  filter: RecordingFilter,
): DownloadSpec<TrainerSubmissionSummary> {
  const fetchPage = kind === 'words' ? fetchRecordingsPage : fetchConversationsPage;
  return {
    slug: `${kind === 'words' ? 'recordings' : 'conversations'}-${filter}`,
    noun: kind === 'words' ? 'recordings' : 'conversations',
    fetchPage: (page) => fetchPage(page, q, filter, EXPORT_PAGE_SIZE),
    columns: [
      { header: 'Recorded at', value: (r) => r.createdAt },
      { header: kind === 'words' ? 'Prompt' : 'Topic', value: (r) => r.promptText },
      { header: 'Dialect', value: (r) => r.dialectTag },
      { header: 'Status', value: (r) => humanizeEnum(r.status) },
      { header: 'Score', value: (r) => r.score },
      { header: 'Composite score', value: (r) => r.compositeScore },
      { header: 'Stake (DL)', value: (r) => r.tokensSpent },
      { header: 'Payout (DL)', value: (r) => r.payoutTokenAmount },
      { header: 'Scored at', value: (r) => r.scoredAt },
      { header: 'Settled at', value: (r) => r.settledAt },
      { header: 'Rejection reason', value: (r) => r.rejectionReason },
    ],
  };
}

/**
 * Infinite, pull-to-refresh list of the trainer's recordings with in-place
 * playback. The Recordings and Scores screens both render through this.
 */
export function RecordingList({
  query,
  header,
  emptyText,
  bottomInset,
}: {
  query: RecordingsQuery;
  header: ReactElement;
  emptyText: string;
  bottomInset: number;
}) {
  const t = useTheme();
  const { refetch } = query;
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refetch();
      return () => player.pause();
    }, [refetch, player]),
  );

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  async function togglePlay(item: TrainerSubmissionSummary) {
    if (playingId === item.id) {
      if (status.playing) {
        player.pause();
      } else {
        if (status.duration > 0 && status.currentTime >= status.duration) void player.seekTo(0);
        player.play();
      }
      return;
    }
    let url = item.audioUrl;
    if (urlsMayHaveExpired(query.dataUpdatedAt)) {
      setLoadingId(item.id);
      const fresh = await refetch();
      setLoadingId(null);
      url =
        fresh.data?.pages.flatMap((p) => p.items).find((i) => i.id === item.id)?.audioUrl ?? null;
    }
    if (!url) return;
    player.replace({ uri: url });
    player.play();
    setPlayingId(item.id);
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={[styles.list, { paddingBottom: bottomInset }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage && !loadingId}
          onRefresh={() => void query.refetch()}
          tintColor={t.accent}
          colors={[t.accent]}
        />
      }
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: space.sm }}>
          {header}
          {query.isError ? <ErrorBanner message={errorMessage(query.error)} /> : null}
        </View>
      }
      ListEmptyComponent={
        query.isLoading ? (
          <ActivityIndicator color={t.accent} style={{ marginTop: space.xl }} />
        ) : (
          <Body muted>{emptyText}</Body>
        )
      }
      ListFooterComponent={
        query.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : undefined
      }
      renderItem={({ item }) => (
        <RecordingRow
          item={item}
          playing={playingId === item.id && status.playing}
          loading={loadingId === item.id || (playingId === item.id && status.isBuffering)}
          onPlay={() => void togglePlay(item)}
        />
      )}
    />
  );
}

export function RecordingRow({
  item,
  playing,
  loading,
  onPlay,
}: {
  item: TrainerSubmissionSummary;
  playing: boolean;
  loading: boolean;
  onPlay?: () => void;
}) {
  const t = useTheme();
  const score = item.compositeScore ?? item.score;
  const canPlay = !!item.audioUrl && !!onPlay;
  return (
    <View style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? `Pause ${item.promptText}` : `Play ${item.promptText}`}
        disabled={!canPlay}
        onPress={onPlay}
        style={[styles.play, { backgroundColor: canPlay ? t.accent : t.surfaceMuted }]}
      >
        {loading ? (
          <ActivityIndicator color={t.onAccent} />
        ) : (
          <Ionicons
            name={playing ? 'pause' : 'play'}
            size={20}
            color={canPlay ? t.onAccent : t.muted}
          />
        )}
      </Pressable>
      <View style={{ flex: 1, gap: space.xs }}>
        <View style={styles.rowTop}>
          <Text style={[styles.prompt, { color: t.ink }]} numberOfLines={2}>
            {item.promptText}
          </Text>
          <Badge label={humanizeEnum(item.status)} tone={STATUS_TONE[item.status] ?? 'neutral'} />
        </View>
        <View style={styles.meta}>
          <Text style={[styles.metaText, { color: t.muted }]}>{formatDate(item.createdAt)}</Text>
          {score !== null ? (
            <Text style={[styles.metaText, { color: t.muted }]}>
              Score {Number(score).toFixed(1)}%
            </Text>
          ) : null}
          {item.payoutTokenAmount ? (
            <Text style={[styles.metaText, { color: t.success }]}>
              +{formatDl(item.payoutTokenAmount)}
            </Text>
          ) : null}
          {item.rejectionReason ? (
            <Text style={[styles.metaText, { color: t.danger }]}>
              {humanizeEnum(item.rejectionReason)}
            </Text>
          ) : null}
          {!item.audioUrl ? (
            <Text style={[styles.metaText, { color: t.muted }]}>Audio removed</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.md,
  },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTop: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  prompt: { flex: 1, fontSize: 16, fontWeight: '800' },
  meta: { flexDirection: 'row', gap: space.md, flexWrap: 'wrap' },
  metaText: { fontSize: 13, fontWeight: '600' },
});

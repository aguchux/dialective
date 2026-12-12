import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { useLauncherClearance } from '@/components/launcher';
import { Badge, Body, ErrorBanner } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDl, humanizeEnum } from '@/lib/format';
import { RECORDING_FILTERS, useMyRecordings, type RecordingFilter } from '@/lib/queries';
import type { SubmissionStatus, TrainerSubmissionSummary } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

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

function isFilter(value: unknown): value is RecordingFilter {
  return typeof value === 'string' && value in RECORDING_FILTERS;
}

function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export default function RecordingsScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState<RecordingFilter>(
    isFilter(params.filter) ? params.filter : 'all',
  );
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 350);

  // The launcher and the Home metrics open this tab with ?filter=...; a new
  // value replaces the chip selection (adjusted during render, not in an effect).
  const [seenParam, setSeenParam] = useState(params.filter);
  if (params.filter !== seenParam) {
    setSeenParam(params.filter);
    if (isFilter(params.filter)) setFilter(params.filter);
  }

  const query = useMyRecordings(q, filter);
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
  const total = query.data?.pages[0]?.total;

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
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: clearance }]}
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
            <AppHeader
              title="Recordings"
              subtitle={
                total !== undefined ? `${total} recording${total === 1 ? '' : 's'}` : undefined
              }
            />
            <View style={[styles.search, { backgroundColor: t.surface, borderColor: t.line }]}>
              <Ionicons name="search" size={18} color={t.muted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search words and sentences"
                placeholderTextColor={t.muted}
                style={[styles.searchInput, { color: t.ink }]}
                returnKeyType="search"
                autoCorrect={false}
                accessibilityLabel="Search recordings"
              />
              {search ? (
                <Pressable
                  onPress={() => setSearch('')}
                  hitSlop={8}
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={18} color={t.muted} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.chips}>
              {(Object.keys(RECORDING_FILTERS) as RecordingFilter[]).map((key) => {
                const selected = key === filter;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setFilter(key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? t.accent : t.surface,
                        borderColor: selected ? t.accent : t.line,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? t.onAccent : t.ink, fontWeight: '800' }}>
                      {RECORDING_FILTERS[key].label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {query.isError ? <ErrorBanner message={errorMessage(query.error)} /> : null}
          </View>
        }
        ListEmptyComponent={
          query.isLoading ? (
            <ActivityIndicator color={t.accent} style={{ marginTop: space.xl }} />
          ) : (
            <Body muted>
              {q
                ? `No recordings match “${q}”.`
                : filter === 'all'
                  ? 'No recordings yet. Open the menu and tap Train to start.'
                  : 'Nothing here yet.'}
            </Body>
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
    </SafeAreaView>
  );
}

function RecordingRow({
  item,
  playing,
  loading,
  onPlay,
}: {
  item: TrainerSubmissionSummary;
  playing: boolean;
  loading: boolean;
  onPlay: () => void;
}) {
  const t = useTheme();
  const score = item.compositeScore ?? item.score;
  return (
    <View style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? `Pause ${item.promptText}` : `Play ${item.promptText}`}
        disabled={!item.audioUrl}
        onPress={onPlay}
        style={[styles.play, { backgroundColor: item.audioUrl ? t.accent : t.surfaceMuted }]}
      >
        {loading ? (
          <ActivityIndicator color={t.onAccent} />
        ) : (
          <Ionicons
            name={playing ? 'pause' : 'play'}
            size={20}
            color={item.audioUrl ? t.onAccent : t.muted}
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
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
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

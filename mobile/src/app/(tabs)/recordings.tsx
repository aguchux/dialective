import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Body, ErrorBanner } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDl, humanizeEnum } from '@/lib/format';
import { useMyRecordings } from '@/lib/queries';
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

export default function RecordingsScreen() {
  const t = useTheme();
  const query = useMyRecordings();
  const { refetch } = query;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const analytics = query.data?.pages[0]?.analytics;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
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
          <View style={{ gap: space.md, marginBottom: space.md }}>
            <Text style={[styles.h1, { color: t.ink }]}>My recordings</Text>
            {analytics ? (
              <Body muted>
                {analytics.totalApproved} approved · {analytics.approvedThisWeek} this week
              </Body>
            ) : null}
            {query.isError ? <ErrorBanner message={errorMessage(query.error)} /> : null}
          </View>
        }
        ListEmptyComponent={
          query.isLoading ? (
            <ActivityIndicator color={t.accent} style={{ marginTop: space.xl }} />
          ) : (
            <Body muted>No recordings yet. Start a training session from Home.</Body>
          )
        }
        ListFooterComponent={
          query.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : undefined
        }
        renderItem={({ item }) => <RecordingRow item={item} />}
      />
    </SafeAreaView>
  );
}

function RecordingRow({ item }: { item: TrainerSubmissionSummary }) {
  const t = useTheme();
  const score = item.compositeScore ?? item.score;
  return (
    <View style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]}>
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
      </View>
      {item.rejectionReason ? (
        <Text style={[styles.metaText, { color: t.danger }]}>{item.rejectionReason}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  h1: { fontSize: 28, fontWeight: '900' },
  row: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm },
  rowTop: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  prompt: { flex: 1, fontSize: 16, fontWeight: '800' },
  meta: { flexDirection: 'row', gap: space.md, flexWrap: 'wrap' },
  metaText: { fontSize: 13, fontWeight: '600' },
});

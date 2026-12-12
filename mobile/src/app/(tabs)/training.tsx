import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AppHeader } from '@/components/AppHeader';
import { SectionTitle } from '@/components/ListControls';
import { Metric, MetricGrid, pct } from '@/components/Metric';
import { useLauncherClearance } from '@/components/launcher';
import { Body, ErrorBanner, Screen } from '@/components/ui';
import { RecordingRow } from '@/features/recordings/RecordingList';
import { errorMessage } from '@/lib/errors';
import { formatDl } from '@/lib/format';
import {
  useDashboard,
  useInReviewCount,
  useMyConversations,
  useMyRecordings,
  usePublicSettings,
  useReport,
} from '@/lib/queries';
import type { TrainerSubmissionSummary } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const PREVIEW = 4;

/**
 * Training is the core of the app: pick a task, see how your recent
 * submissions are doing, and jump to the full searchable list.
 */
export default function TrainingScreen() {
  const clearance = useLauncherClearance();
  const { user } = useAuth();
  const settings = usePublicSettings();
  const dashboard = useDashboard();
  const report = useReport();
  const inReview = useInReviewCount();
  const conversationsOn = !!settings.data?.domainConversationTaskEnabled;
  const validationOn =
    !!settings.data?.dialectValidationTaskEnabled &&
    Number(settings.data?.dialectValidationPayoutTokens ?? 0) > 0;
  const words = useMyRecordings('', 'all');
  const conversations = useMyConversations('', 'all', conversationsOn);

  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const refetchAll = useCallback(() => {
    void dashboard.refetch();
    void report.refetch();
    void inReview.refetch();
    void words.refetch();
    if (conversationsOn) void conversations.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
  }, [conversationsOn]);

  useFocusEffect(
    useCallback(() => {
      refetchAll();
      return () => player.pause();
    }, [refetchAll, player]),
  );

  function togglePlay(item: TrainerSubmissionSummary) {
    if (playingId === item.id && status.playing) {
      player.pause();
      return;
    }
    if (!item.audioUrl) return;
    if (playingId !== item.id) player.replace({ uri: item.audioUrl });
    else if (status.duration > 0 && status.currentTime >= status.duration) void player.seekTo(0);
    player.play();
    setPlayingId(item.id);
  }

  const d = dashboard.data;
  const r = report.data?.totals;
  const held = user?.onAuditHold;
  const recentWords = words.data?.pages[0]?.items.slice(0, PREVIEW) ?? [];
  const recentConversations = conversations.data?.pages[0]?.items.slice(0, PREVIEW) ?? [];
  const weekRecordings = (report.data?.daily ?? [])
    .slice(-7)
    .reduce((sum, day) => sum + day.recordings, 0);

  const row = (item: TrainerSubmissionSummary) => (
    <RecordingRow
      key={item.id}
      item={item}
      playing={playingId === item.id && status.playing}
      loading={playingId === item.id && status.isBuffering}
      onPlay={() => togglePlay(item)}
    />
  );

  return (
    <Screen
      refreshing={dashboard.isRefetching || words.isRefetching}
      onRefresh={refetchAll}
      contentStyle={{ paddingBottom: clearance }}
    >
      <AppHeader title="Training" subtitle="Record your dialect and earn Dial" />
      {held ? (
        <ErrorBanner message="Your account is under review, so training is paused. We'll notify you when it's cleared." />
      ) : null}
      {dashboard.error ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}

      <MetricGrid>
        <Metric
          icon="mic"
          label="This week"
          value={report.data ? String(weekRecordings) : '—'}
          sub={r ? `${r.recordings} recordings in total` : 'recordings'}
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
          icon="wallet"
          label="Balance"
          value={d ? formatDl(d.balance, 0) : '—'}
          sub={d ? `${formatDl(d.taskTokenCost)} per task` : 'available'}
          onPress={() => router.push('/tokens')}
        />
      </MetricGrid>

      <SectionTitle title="Choose a task" />
      <Task
        icon="text"
        title="Words & sentences"
        text="See or hear a word or sentence and say it in your dialect."
        meta={d ? `Stakes ${formatDl(d.taskTokenCost)} · paid when scored` : undefined}
        href="/train"
        disabled={held}
      />
      {conversationsOn ? (
        <Task
          icon="chatbubbles"
          title="Domain conversation"
          text="Answer an everyday scenario out loud, in a longer natural reply."
          meta="15–60 second recordings"
          href="/conversation"
          disabled={held}
        />
      ) : null}
      {validationOn ? (
        <Task
          icon="checkmark-done-circle"
          title="Dialect validation"
          text="Listen to other trainers and confirm the word they said."
          meta={`Earn ${formatDl(settings.data?.dialectValidationPayoutTokens)} per check · no stake`}
          href="/validate"
          disabled={held}
        />
      ) : null}

      <SectionTitle
        title="Recent recordings"
        onSeeAll={() => router.navigate({ pathname: '/recordings', params: { kind: 'words' } })}
      />
      {recentWords.length ? (
        recentWords.map(row)
      ) : (
        <Body muted>{words.isLoading ? 'Loading…' : 'No recordings yet. Pick a task above.'}</Body>
      )}

      {conversationsOn ? (
        <>
          <SectionTitle
            title="Recent conversations"
            onSeeAll={() =>
              router.navigate({ pathname: '/recordings', params: { kind: 'conversations' } })
            }
          />
          {recentConversations.length ? (
            recentConversations.map(row)
          ) : (
            <Body muted>{conversations.isLoading ? 'Loading…' : 'No conversations yet.'}</Body>
          )}
        </>
      ) : null}
    </Screen>
  );
}

function Task({
  icon,
  title,
  text,
  meta,
  href,
  disabled,
}: {
  icon: IconName;
  title: string;
  text: string;
  meta?: string;
  href: Href;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        styles.task,
        {
          backgroundColor: t.surface,
          borderColor: t.line,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.taskIcon, { backgroundColor: t.accent }]}>
        <Ionicons name={icon} size={26} color={t.onAccent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '900' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{text}</Text>
        {meta ? (
          <Text style={{ color: t.accent, fontSize: 12, fontWeight: '800' }}>{meta}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  taskIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

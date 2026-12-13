import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { RECENT_COUNT, RecentSection } from '../../components/ListControls';
import type { SubmissionsPage, TrainerSubmissionSummary } from '../../lib/types';
import { RecordingRow } from './RecordingList';

/**
 * One player for every recording preview on a screen, so starting one
 * stops any other. Pauses when the screen loses focus.
 */
export function usePreviewPlayer() {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useFocusEffect(useCallback(() => () => player.pause(), [player]));

  const toggle = useCallback(
    (item: TrainerSubmissionSummary) => {
      if (playingId === item.id && status.playing) {
        player.pause();
        return;
      }
      if (!item.audioUrl) return;
      if (playingId !== item.id) player.replace({ uri: item.audioUrl });
      else if (status.duration > 0 && status.currentTime >= status.duration) void player.seekTo(0);
      player.play();
      setPlayingId(item.id);
    },
    [player, playingId, status.currentTime, status.duration, status.playing],
  );

  return {
    toggle,
    isPlaying: (id: string) => playingId === id && status.playing,
    isLoading: (id: string) => playingId === id && status.isBuffering,
  };
}

/** The newest recordings from a list query, with "See more" to the full list. */
export function RecentRecordings({
  title,
  query,
  player,
  onSeeMore,
  emptyText,
}: {
  title: string;
  query: UseInfiniteQueryResult<InfiniteData<SubmissionsPage>>;
  player: ReturnType<typeof usePreviewPlayer>;
  onSeeMore: () => void;
  emptyText: string;
}) {
  const items = query.data?.pages[0]?.items.slice(0, RECENT_COUNT) ?? [];
  const total = query.data?.pages[0]?.total;
  return (
    <RecentSection
      title={title}
      onSeeMore={onSeeMore}
      seeMoreLabel={total && total > items.length ? `See all ${total}` : 'See more'}
      loading={query.isLoading}
      emptyText={emptyText}
    >
      {items.map((item) => (
        <RecordingRow
          key={item.id}
          item={item}
          playing={player.isPlaying(item.id)}
          loading={player.isLoading(item.id)}
          onPlay={() => player.toggle(item)}
        />
      ))}
    </RecentSection>
  );
}

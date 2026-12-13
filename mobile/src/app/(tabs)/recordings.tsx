import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { DownloadButton } from '@/components/DownloadButton';
import { Chips, SearchBar } from '@/components/ListControls';
import { useLauncherClearance } from '@/components/launcher';
import { RecordingList, recordingDownload } from '@/features/recordings/RecordingList';
import { useDebounced } from '@/lib/hooks';
import {
  RECORDING_FILTERS,
  useMyConversations,
  useMyRecordings,
  usePublicSettings,
  type RecordingFilter,
} from '@/lib/queries';
import { space, useTheme } from '@/theme';

type Kind = 'words' | 'conversations';

function isFilter(value: unknown): value is RecordingFilter {
  return typeof value === 'string' && value in RECORDING_FILTERS;
}

function isKind(value: unknown): value is Kind {
  return value === 'words' || value === 'conversations';
}

const FILTER_OPTIONS = (Object.keys(RECORDING_FILTERS) as RecordingFilter[]).map((key) => ({
  key,
  label: RECORDING_FILTERS[key].label,
}));

/**
 * Every training submission, searchable and filterable, with playback:
 * word and sentence recordings, and Domain Conversation takes.
 */
export default function RecordingsScreen() {
  const t = useTheme();
  const clearance = useLauncherClearance();
  const settings = usePublicSettings();
  const params = useLocalSearchParams<{ filter?: string; kind?: string }>();
  const [filter, setFilter] = useState<RecordingFilter>(
    isFilter(params.filter) ? params.filter : 'all',
  );
  const [kind, setKind] = useState<Kind>(isKind(params.kind) ? params.kind : 'words');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 350);

  // The launcher, Home and Training open this tab with ?filter= / ?kind=; a
  // new value replaces the selection (adjusted during render, not in an effect).
  const [seen, setSeen] = useState({ filter: params.filter, kind: params.kind });
  if (params.filter !== seen.filter || params.kind !== seen.kind) {
    setSeen({ filter: params.filter, kind: params.kind });
    if (isFilter(params.filter)) setFilter(params.filter);
    if (isKind(params.kind)) setKind(params.kind);
  }

  const showConversations =
    settings.data?.domainConversationTaskEnabled || kind === 'conversations';
  const words = useMyRecordings(q, filter, kind === 'words');
  const conversations = useMyConversations(q, filter, kind === 'conversations');
  const query = kind === 'words' ? words : conversations;
  const total = query.data?.pages[0]?.total;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <RecordingList
        query={query}
        bottomInset={clearance}
        emptyText={
          q
            ? `No recordings match “${q}”.`
            : filter === 'all'
              ? 'No recordings yet. Open the menu and tap Train to start.'
              : 'Nothing here yet.'
        }
        header={
          <View style={{ gap: space.md }}>
            <AppHeader
              title="Recordings"
              subtitle={
                total !== undefined ? `${total} recording${total === 1 ? '' : 's'}` : undefined
              }
            />
            {showConversations ? (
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
              placeholder={
                kind === 'words' ? 'Search words and sentences' : 'Search prompts and topics'
              }
              trailing={<DownloadButton spec={recordingDownload(kind, q, filter)} />}
            />
            <Chips options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
          </View>
        }
      />
    </SafeAreaView>
  );
}

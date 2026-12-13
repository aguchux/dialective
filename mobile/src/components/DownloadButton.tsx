import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { collectPages, type CsvColumn } from '../lib/csv';
import { shareCsv } from '../lib/export';
import { radius, useTheme } from '../theme';
import { useFeedback } from './feedback';

interface Page<T> {
  items: T[];
  page: number;
  totalPages: number;
}

export interface DownloadSpec<T> {
  /** File name stem, e.g. "earnings". */
  slug: string;
  /** Plural noun for the toast, e.g. "entries". */
  noun: string;
  /** Fetches one page of exactly what the list shows (same search and filter). */
  fetchPage: (page: number) => Promise<Page<T>>;
  columns: readonly CsvColumn<T>[];
}

/**
 * Downloads everything the list is showing (with its current search and
 * filter, up to 2,000 rows) as a CSV through the share sheet.
 */
export function DownloadButton<T>({ spec }: { spec: DownloadSpec<T> }) {
  const t = useTheme();
  const feedback = useFeedback();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const { rows, truncated } = await collectPages(spec.fetchPage);
      if (rows.length === 0) {
        feedback.info('Nothing to download', `No ${spec.noun} match this view.`);
        return;
      }
      const shared = await shareCsv(spec.slug, rows, spec.columns);
      if (!shared) {
        feedback.error('Downloads aren’t available on this device');
        return;
      }
      feedback.success(
        `${rows.length.toLocaleString('en-US')} ${spec.noun} exported`,
        truncated ? 'Only the newest 2,000 are included.' : 'Saved as a CSV file.',
      );
    } catch (err) {
      feedback.error('Download failed', err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Download ${spec.noun} as CSV`}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={() => void run()}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: t.surface, borderColor: t.line, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={t.accent} />
      ) : (
        <Ionicons name="download-outline" size={22} color={t.accent} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

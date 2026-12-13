import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { csvFilename, toCsv, type CsvColumn } from './csv';

/**
 * Writes rows to a CSV in the app's cache and opens the share sheet, so the
 * trainer can save it to Files/Drive, email it or open it in a spreadsheet.
 * Returns false when this device can't share files.
 */
export async function shareCsv<T>(
  slug: string,
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = new File(Paths.cache, csvFilename(slug));
  if (file.exists) file.delete();
  file.create();
  file.write(toCsv(rows, columns));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Download CSV',
  });
  return true;
}

/**
 * CSV for the "Download" button on every list. Pure (no runtime imports) so
 * it is unit-tested with node:test.
 */
export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

/** RFC 4180 quoting, plus a guard against spreadsheet formula injection. */
export function csvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let value = String(raw);
  // A cell starting with = + - @ (or a tab/CR) runs as a formula in Excel and
  // Sheets; prefix a quote so text a user typed can't execute. Plain negative
  // numbers are left alone so amounts stay numeric.
  if (/^[=+\-@\t\r]/.test(value) && !/^-?\d+(\.\d+)?$/.test(value)) value = `'${value}`;
  if (/[",\r\n]/.test(value)) value = `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => csvCell(c.value(row))).join(','));
  // CRLF line ends and a BOM so Excel opens UTF-8 (dialect names) correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** e.g. "earnings-2026-12-13.csv"; the slug keeps only safe filename characters. */
export function csvFilename(slug: string, now: Date = new Date()): string {
  const safe =
    slug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'export';
  return `${safe}-${now.toISOString().slice(0, 10)}.csv`;
}

interface Page<T> {
  items: T[];
  page: number;
  totalPages: number;
}

/** Fetches page after page until the last one or `cap` rows, whichever comes first. */
export async function collectPages<T>(
  fetchPage: (page: number) => Promise<Page<T>>,
  cap = 2000,
): Promise<{ rows: T[]; truncated: boolean }> {
  const rows: T[] = [];
  let page = 1;
  for (;;) {
    const result = await fetchPage(page);
    rows.push(...result.items);
    if (rows.length >= cap) return { rows: rows.slice(0, cap), truncated: true };
    if (result.page >= result.totalPages || result.items.length === 0) {
      return { rows, truncated: false };
    }
    page += 1;
  }
}

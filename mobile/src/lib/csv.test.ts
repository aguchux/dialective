import assert from 'node:assert/strict';
import { test } from 'node:test';

import { collectPages, csvCell, csvFilename, toCsv } from './csv.ts';

test('csvCell quotes commas, quotes and newlines', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(12.5), '12.5');
});

test('csvCell neutralises formulas but keeps negative numbers', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('+cmd'), "'+cmd");
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell('-12.50'), '-12.50');
  assert.equal(csvCell('-x'), "'-x");
});

test('toCsv writes a BOM, a header row and CRLF lines', () => {
  const csv = toCsv(
    [{ a: 1, b: 'x,y' }],
    [
      { header: 'A', value: (r) => r.a },
      { header: 'B', value: (r) => r.b },
    ],
  );
  assert.equal(csv, '﻿A,B\r\n1,"x,y"\r\n');
});

test('csvFilename slugs and dates the name', () => {
  assert.equal(
    csvFilename('My Earnings!', new Date('2026-12-13T10:00:00Z')),
    'my-earnings-2026-12-13.csv',
  );
  assert.equal(csvFilename('***', new Date('2026-12-13T10:00:00Z')), 'export-2026-12-13.csv');
});

test('collectPages walks every page and stops at the cap', async () => {
  const pages = [
    { items: [1, 2], page: 1, totalPages: 3 },
    { items: [3, 4], page: 2, totalPages: 3 },
    { items: [5], page: 3, totalPages: 3 },
  ];
  const all = await collectPages(async (p) => pages[p - 1]!);
  assert.deepEqual(all, { rows: [1, 2, 3, 4, 5], truncated: false });
  const capped = await collectPages(async (p) => pages[p - 1]!, 3);
  assert.deepEqual(capped, { rows: [1, 2, 3], truncated: true });
});

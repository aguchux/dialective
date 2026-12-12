import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  NoiseAccumulator,
  classifyNoise,
  contentTypeForUri,
  countPromptWords,
  dbfsToLinear,
  maxRecordingMs,
  requiresTypedResponse,
} from './training-rules.ts';
import type { WordTrainingAssignment } from '../../lib/types.ts';

test('countPromptWords treats empty prompts as one word', () => {
  assert.equal(countPromptWords(null), 1);
  assert.equal(countPromptWords('   '), 1);
  assert.equal(countPromptWords('  good   morning friend '), 3);
});

test('maxRecordingMs scales per word and clamps to the ceiling', () => {
  assert.equal(maxRecordingMs('water', 5, 180), 5_000);
  assert.equal(maxRecordingMs('how are you today', 5, 180), 20_000);
  assert.equal(maxRecordingMs('one two three four five', 10, 30), 30_000);
});

test('maxRecordingMs falls back to defaults for missing or invalid settings', () => {
  assert.equal(maxRecordingMs('a b', undefined, undefined), 10_000);
  assert.equal(maxRecordingMs('a b', 0, Number.NaN), 10_000);
});

test('dbfsToLinear maps silence and full scale', () => {
  assert.equal(dbfsToLinear(-160), 1e-8);
  assert.equal(dbfsToLinear(0), 1);
  assert.equal(dbfsToLinear(null), 0);
  assert.ok(Math.abs(dbfsToLinear(-20) - 0.1) < 1e-9);
});

test('classifyNoise uses the web thresholds', () => {
  assert.equal(classifyNoise(0.05), 'QUIET');
  assert.equal(classifyNoise(0.09), 'FAIR');
  assert.equal(classifyNoise(0.22), 'NOISY');
});

test('NoiseAccumulator averages linear levels across a take', () => {
  const acc = new NoiseAccumulator();
  assert.equal(acc.rating, 'QUIET');
  acc.add(-40); // 0.01
  acc.add(-6); // ~0.5
  assert.equal(acc.rating, 'NOISY'); // mean ~0.255
  acc.reset();
  acc.add(-30);
  acc.add(undefined);
  assert.equal(acc.rating, 'QUIET');
});

test('requiresTypedResponse follows wordId', () => {
  const base = {
    assignmentId: 'a',
    direction: 'ENGLISH_TO_DIALECT',
    promptText: 'x',
    sourceLanguage: 'English',
    responseLanguage: 'Igbo',
    dialectTag: 'ig',
    dialectKeyboardLayout: null,
    phraseTierJustReached: false,
  } as const;
  assert.equal(requiresTypedResponse({ ...base, wordId: 'w1' } as WordTrainingAssignment), true);
  assert.equal(requiresTypedResponse({ ...base, wordId: null } as WordTrainingAssignment), false);
});

test('contentTypeForUri maps recorder output to an allowlisted type', () => {
  assert.equal(contentTypeForUri('file:///cache/rec-1.m4a'), 'audio/mp4');
  assert.equal(contentTypeForUri('file:///cache/rec-1.wav'), 'audio/wav');
  assert.equal(contentTypeForUri('file:///cache/rec'), 'audio/mp4');
});

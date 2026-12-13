import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextVersion } from './bump-version.mjs';

test('patch, minor and major bumps', () => {
  assert.equal(nextVersion('1.2.3', 'patch'), '1.2.4');
  assert.equal(nextVersion('1.2.3', 'minor'), '1.3.0');
  assert.equal(nextVersion('1.2.3', 'major'), '2.0.0');
});

test('an explicit version must be higher', () => {
  assert.equal(nextVersion('1.2.3', '1.10.0'), '1.10.0');
  assert.throws(() => nextVersion('1.2.3', '1.2.3'));
  assert.throws(() => nextVersion('1.2.3', '1.1.9'));
});

test('rejects anything else', () => {
  assert.throws(() => nextVersion('1.2.3', 'bogus'));
  assert.throws(() => nextVersion('1.2.3', undefined));
  assert.throws(() => nextVersion('1.2', 'patch'));
});

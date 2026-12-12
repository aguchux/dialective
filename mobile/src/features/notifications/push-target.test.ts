import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pushTargetUrl } from './push-target.ts';

const WEB = 'https://www.dialectlibrary.com';

test('site paths open on the web app', () => {
  assert.equal(pushTargetUrl('/learn/intro', WEB), `${WEB}/learn/intro`);
  assert.equal(pushTargetUrl('  /blog/x  ', WEB), `${WEB}/blog/x`);
});

test('https URLs open as-is', () => {
  assert.equal(
    pushTargetUrl('https://community.dialectlibrary.com/p/1', WEB),
    'https://community.dialectlibrary.com/p/1',
  );
});

test('anything else is ignored', () => {
  for (const href of [
    null,
    undefined,
    42,
    '',
    '   ',
    '//evil.example',
    'http://x.com',
    'javascript:alert(1)',
    'tel:123',
  ]) {
    assert.equal(pushTargetUrl(href, WEB), null, String(href));
  }
});

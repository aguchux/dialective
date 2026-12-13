import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appRouteFor, pushTargetUrl } from './push-target.ts';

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

test('https URLs off the allowed hosts are ignored', () => {
  for (const href of [
    'https://evil.example/login',
    'https://dialectlibrary.com.evil.example/x',
    'https://user@evil.example',
    'https://evil-dialectlibrary.com/x',
  ]) {
    assert.equal(pushTargetUrl(href, WEB), null, href);
  }
  assert.equal(pushTargetUrl('https://wa.me/447424448030', WEB), 'https://wa.me/447424448030');
  assert.equal(
    pushTargetUrl('https://dialectlibrary.com/faq', WEB),
    'https://dialectlibrary.com/faq',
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

test('dashboard views with an app screen open in the app', () => {
  assert.equal(appRouteFor('/dashboard?view=earnings', WEB), '/earnings');
  assert.equal(appRouteFor('/dashboard?view=tokens&kyc=complete', WEB), '/tokens');
  assert.equal(appRouteFor('/dashboard', WEB), '/');
  assert.equal(appRouteFor('/dashboard/payout-accounts/', WEB), '/payout-accounts');
  assert.equal(appRouteFor(`${WEB}/dashboard?view=scores`, WEB), '/scores');
  assert.equal(appRouteFor('https://dialectlibrary.com/dashboard?view=training', WEB), '/training');
});

test('everything else stays on the web', () => {
  assert.equal(appRouteFor('/learn/intro', WEB), null);
  assert.equal(appRouteFor('/dashboard?view=market', WEB), null);
  assert.equal(appRouteFor('https://community.dialectlibrary.com/dashboard?view=home', WEB), null);
  assert.equal(appRouteFor('//evil.example/dashboard', WEB), null);
  assert.equal(appRouteFor(42, WEB), null);
});

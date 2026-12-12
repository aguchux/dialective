import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avatarContentType } from './avatar-type.ts';

test('uses the MIME type when it is an allowed image type', () => {
  assert.equal(avatarContentType('image/png', 'file:///x.bin'), 'image/png');
  assert.equal(avatarContentType('image/jpg', 'file:///x'), 'image/jpeg');
  assert.equal(avatarContentType('IMAGE/WEBP', 'file:///x'), 'image/webp');
});

test('falls back to the file extension', () => {
  assert.equal(avatarContentType(undefined, 'file:///a/b/photo.JPEG'), 'image/jpeg');
  assert.equal(avatarContentType(null, 'file:///photo.png?v=1'), 'image/png');
});

test('rejects types the server does not accept', () => {
  assert.equal(avatarContentType('image/heic', 'file:///p.heic'), null);
  assert.equal(avatarContentType(undefined, 'file:///p.gif'), null);
});

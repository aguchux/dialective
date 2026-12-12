import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { api } from '../../lib/api';
import type { AvatarUploadUrl, PublicUser } from '../../lib/types';
import { AVATAR_MAX_BYTES, avatarContentType } from './avatar-type';

/**
 * Pick a square photo and make it the profile photo, the same three steps as
 * a recording upload: ask api for a presigned PUT to a key it generates, PUT
 * the bytes straight to Spaces with exactly the signed Content-Type, then
 * confirm the key. Resolves to null if the trainer cancels the picker.
 */
export async function pickAndUploadAvatar(): Promise<PublicUser | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];

  const contentType = avatarContentType(asset.mimeType, asset.uri);
  if (!contentType) throw new Error('Please choose a JPEG, PNG or WebP photo.');
  if (asset.fileSize && asset.fileSize > AVATAR_MAX_BYTES) {
    throw new Error('That photo is larger than 5 MB. Please choose a smaller one.');
  }

  const upload = await api.post<AvatarUploadUrl>('/auth/me/avatar/upload-url', { contentType });
  const bytes = await new File(asset.uri).bytes();
  const put = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      // The URL is signed with ACL public-read, and Spaces only applies it
      // when the matching header is sent; without it the photo is stored
      // private and every avatar URL returns 403 (same lesson as
      // frontend/components/trainer/TestimonyDialog.tsx).
      'x-amz-acl': 'public-read',
    },
    body: bytes,
  });
  if (!put.ok) throw new Error('The photo upload failed. Please try again.');

  return api.put<PublicUser>('/auth/me/avatar', { key: upload.key });
}

export function removeAvatar(): Promise<PublicUser> {
  return api.delete<PublicUser>('/auth/me/avatar');
}

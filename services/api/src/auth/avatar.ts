/**
 * Trainer profile photos live in the public marketing bucket (the same
 * public-read bucket DYK images and marketing assets use), under a key the
 * server generates: avatars/<userId>/<uuid>.<ext>. The client never names
 * the key or the bucket.
 */
export const AVATAR_CONTENT_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type AvatarContentType = keyof typeof AVATAR_CONTENT_TYPES;

/** Largest photo accepted when the upload is confirmed. */
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export function avatarBucket(): string {
  return process.env.SPACES_MARKETING_BUCKET ?? 'dialectiva-marketing';
}

export function avatarKeyPrefix(userId: string): string {
  return `avatars/${userId}/`;
}

/**
 * Public URL for a stored avatar key, or null. Mirrors
 * StorageService.getPublicObjectUrl, but returns null instead of throwing
 * when SPACES_ENDPOINT is unset, because it runs inside toPublicUser on
 * every profile read.
 */
export function avatarPublicUrl(key: string | null | undefined): string | null {
  const endpoint = process.env.SPACES_ENDPOINT;
  if (!key || !endpoint) return null;
  try {
    const host = new URL(endpoint).host;
    return `https://${avatarBucket()}.${host}/${key.split('/').map(encodeURIComponent).join('/')}`;
  } catch {
    return null;
  }
}

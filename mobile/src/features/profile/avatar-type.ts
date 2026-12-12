/**
 * The image types PUT /auth/me/avatar accepts (services/api/src/auth/avatar.ts),
 * picked from the asset's MIME type or, failing that, its file extension.
 */
export type AvatarContentType = 'image/jpeg' | 'image/png' | 'image/webp';

const BY_EXTENSION: Record<string, AvatarContentType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function avatarContentType(
  mimeType: string | null | undefined,
  uri: string,
): AvatarContentType | null {
  const mime = mimeType?.toLowerCase();
  if (mime === 'image/jpg') return 'image/jpeg';
  if (mime && Object.values(BY_EXTENSION).includes(mime as AvatarContentType)) {
    return mime as AvatarContentType;
  }
  const ext = uri.split('?')[0]?.split('.').pop()?.toLowerCase() ?? '';
  return BY_EXTENSION[ext] ?? null;
}

/** Same cap the server enforces. */
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

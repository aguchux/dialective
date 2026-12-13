import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

import { api } from '@/lib/api';
import type { VdclDocumentLink, VdclShareLink } from '@/lib/types';

import { shareMessage } from './licence-rules';

/**
 * The licence documents are private objects; api hands out a short-lived
 * presigned link (and logs the download). We pull the file into the app's
 * cache and open the share sheet, where the trainer can save it to Files,
 * Drive or Photos, or send it on.
 */
async function shareDocument(
  versionId: string,
  kind: 'png' | 'pdf',
  filename: string,
): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const link = await api.get<VdclDocumentLink>(`/vdcl/versions/${versionId}/documents/${kind}`);
  const file = await File.downloadFileAsync(link.url, new File(Paths.cache, filename), {
    idempotent: true,
  });
  await Sharing.shareAsync(
    file.uri,
    kind === 'png'
      ? { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share certificate' }
      : { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save licence' },
  );
  return true;
}

function safeName(licenceKey: string, version: number, suffix: string) {
  return `${licenceKey.replace(/[^A-Za-z0-9-]/g, '')}-v${version}-${suffix}`;
}

/** The PNG certificate: the shareable summary with its verification QR code. */
export function shareCertificate(versionId: string, licenceKey: string, version: number) {
  return shareDocument(versionId, 'png', safeName(licenceKey, version, 'certificate.png'));
}

/** The full signed licence PDF, for the trainer's own records. */
export function saveLicencePdf(versionId: string, licenceKey: string, version: number) {
  return shareDocument(versionId, 'pdf', safeName(licenceKey, version, 'licence.pdf'));
}

/** A public link anyone can open to confirm the licence is genuine and in force. */
export async function shareVerificationLink(versionId: string) {
  const link = await api.get<VdclShareLink>(`/vdcl/versions/${versionId}/share`);
  await Share.share({
    message: shareMessage(link.licenceKey, link.version, link.verificationUrl),
    url: link.verificationUrl,
    title: 'Voice Dataset Contributor Licence',
  });
}

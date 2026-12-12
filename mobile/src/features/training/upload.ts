import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';

import { api } from '../../lib/api';
import type { SubmitRecordingResult, UploadUrlResult } from '../../lib/types';
import { contentTypeForUri } from './training-rules';

export interface SubmitTakeInput {
  assignmentId: string;
  uri: string;
  durationMs: number;
  noiseRating: 'NOISY' | 'FAIR' | 'QUIET';
  responseText?: string;
}

/**
 * Same three steps as the web dialog: ask api for a presigned PUT scoped to
 * a server-generated key, PUT the audio straight to Spaces (never proxied
 * through api), then submit the assignment with that bucket/key.
 */
export async function submitTake(input: SubmitTakeInput): Promise<SubmitRecordingResult> {
  const contentType = contentTypeForUri(input.uri);
  const upload = await api.post<UploadUrlResult>('/words/recordings/upload-url', {
    assignmentId: input.assignmentId,
    contentType,
  });

  // Raw bytes with an explicit Content-Type: the presigned URL is signed for
  // exactly this type, so nothing may substitute the file's own MIME guess.
  const bytes = await new File(input.uri).bytes();
  const put = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: bytes,
  });
  if (!put.ok) throw new Error('The audio upload failed. Please try again.');

  const result = await api.post<SubmitRecordingResult>('/words/recordings', {
    assignmentId: input.assignmentId,
    ...(input.responseText ? { responseText: input.responseText } : {}),
    bucket: upload.bucket,
    audioKey: upload.key,
    durationMs: input.durationMs,
    noiseRating: input.noiseRating,
  });

  // The local take is scratch only; object storage is authoritative.
  try {
    new File(input.uri).delete();
  } catch {
    // already gone -- nothing to clean up
  }
  return result;
}

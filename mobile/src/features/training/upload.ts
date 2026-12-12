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
  const upload = await uploadTake('/words/recordings/upload-url', input.assignmentId, input.uri);

  const result = await api.post<SubmitRecordingResult>('/words/recordings', {
    assignmentId: input.assignmentId,
    ...(input.responseText ? { responseText: input.responseText } : {}),
    bucket: upload.bucket,
    audioKey: upload.key,
    durationMs: input.durationMs,
    noiseRating: input.noiseRating,
  });

  discardLocalTake(input.uri);
  return result;
}

/** Presign (for a server-generated key), then PUT the take's bytes straight to Spaces. */
async function uploadTake(
  uploadUrlPath: string,
  assignmentId: string,
  uri: string,
): Promise<UploadUrlResult> {
  const contentType = contentTypeForUri(uri);
  const upload = await api.post<UploadUrlResult>(uploadUrlPath, { assignmentId, contentType });

  // Raw bytes with an explicit Content-Type: the presigned URL is signed for
  // exactly this type, so nothing may substitute the file's own MIME guess.
  const bytes = await new File(uri).bytes();
  const put = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: bytes,
  });
  if (!put.ok) throw new Error('The audio upload failed. Please try again.');
  return upload;
}

/** The local take is scratch only; object storage is authoritative. */
function discardLocalTake(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // already gone -- nothing to clean up
  }
}

/** Domain Conversation: the same presign, PUT, submit steps on its own routes. */
export async function submitConversationTake(input: {
  assignmentId: string;
  uri: string;
  durationMs: number;
  noiseRating: 'NOISY' | 'FAIR' | 'QUIET';
}): Promise<{ recordingId: string; status: 'saved' }> {
  const upload = await uploadTake(
    '/domain-conversations/recordings/upload-url',
    input.assignmentId,
    input.uri,
  );
  const result = await api.post<{ recordingId: string; status: 'saved' }>(
    '/domain-conversations/recordings',
    {
      assignmentId: input.assignmentId,
      bucket: upload.bucket,
      audioKey: upload.key,
      durationMs: input.durationMs,
      noiseRating: input.noiseRating,
    },
  );
  discardLocalTake(input.uri);
  return result;
}

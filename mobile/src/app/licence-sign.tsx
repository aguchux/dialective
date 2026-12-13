import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Line } from '@/components/Metric';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Body, Button, Card, Checkbox, ErrorBanner, Field, Screen } from '@/components/ui';
import { plural, purposeTitle } from '@/features/licence/licence-rules';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDuration } from '@/lib/format';
import { queryKeys, useLicenceReview } from '@/lib/queries';
import type { OtpRequestResult, VdclSignResult } from '@/lib/types';
import { space, useTheme } from '@/theme';

/**
 * Step 2: review exactly what this version covers and sign it. The code we
 * email is bound to this manifest, so a dataset that changed after review
 * cannot be signed. Once signed, the system countersigns straight away and
 * the licence is in force, with its certificate ready to share.
 */

const VERSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function LicenceSignScreen() {
  const t = useTheme();
  const params = useLocalSearchParams<{ versionId: string }>();
  // Arrives from a deep link, so only an id-shaped value reaches an API path.
  const versionId = VERSION_ID.test(params.versionId ?? '') ? params.versionId : undefined;
  const { user } = useAuth();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const review = useLicenceReview(versionId);
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);

  const v = review.data;
  const compiling = v && ['DRAFT', 'PENDING_COMPILATION'].includes(v.status);
  const signable = v?.status === 'PENDING_REVIEW' && !v.signedAt && !!v.manifest;

  const done = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.licence });
    router.replace('/licence');
  };

  async function sign() {
    if (!versionId) return;
    const result = await feedback.otp<VdclSignResult>({
      title: 'Sign your licence',
      message: 'We emailed you a 6-digit code. Entering it signs this version.',
      icon: 'create',
      sentTo: 'your email',
      confirmLabel: 'Sign licence',
      request: () => api.post<OtpRequestResult>(`/vdcl/versions/${versionId}/signing-otp`),
      verify: (code, otpRequestId) =>
        api.post<VdclSignResult>(`/vdcl/versions/${versionId}/sign`, {
          otpRequestId,
          code,
          signatureKind: 'typed',
          signatureLabel: name.trim(),
        }),
    });
    if (result === null) return;
    if (result.status === 'ACTIVE') {
      feedback.success('Your licence is in force', 'Your certificate is ready to share.');
    } else {
      feedback.info('Signed', 'Your licence will be bound shortly.');
    }
    done();
  }

  async function discard() {
    if (!versionId) return;
    const ok = await feedback.confirm({
      title: 'Discard this version?',
      message: 'Nothing is signed yet. Your current licence is not affected.',
      icon: 'trash',
      tone: 'danger',
      confirmLabel: 'Discard',
      onConfirm: () => api.delete(`/vdcl/versions/${versionId}`),
      successToast: 'Version discarded',
    });
    if (ok) done();
  }

  return (
    <Screen refreshing={review.isRefetching} onRefresh={() => void review.refetch()}>
      <SubHeader title={v ? `Licence version ${v.version}` : 'Licence'} />
      <ErrorBanner message={review.error ? errorMessage(review.error) : null} />
      {review.isLoading || compiling ? (
        <Body muted>Preparing your licence. This takes a moment…</Body>
      ) : null}

      {v?.manifest ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>What it covers</Text>
          <Line label="Recordings" value={v.manifest.recordingCount.toLocaleString()} />
          <Line label="Total audio" value={formatDuration(Number(v.manifest.totalDurationMs))} />
          <Line label="With transcripts" value={v.manifest.transcriptCount.toLocaleString()} />
          {v.dialectTags.length ? <Line label="Dialects" value={v.dialectTags.join(', ')} /> : null}
          {v.manifest.excludedCount > 0 ? (
            <Body muted>
              {plural(v.manifest.excludedCount, 'recording')} left out (not yet scored, rejected or
              without audio).
            </Body>
          ) : null}
        </Card>
      ) : null}

      {v?.purposes.length ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>Uses you allow</Text>
          {v.purposes.map((p) => (
            <Body key={p.purpose}>• {purposeTitle(p.purpose)}</Body>
          ))}
          <Body muted>
            Voice cloning is never allowed. Your name is never shown to organisations.
          </Body>
        </Card>
      ) : null}

      {signable ? (
        <Card style={{ gap: space.md, borderColor: t.accent }}>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>Sign</Text>
          <Field
            label="Your full name"
            value={name}
            onChangeText={setName}
            placeholder={[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Full name'}
            autoCapitalize="words"
            hint="Typed as your signature."
          />
          <Checkbox
            checked={agreed}
            onChange={setAgreed}
            label="I license these recordings to Dialect Library for the uses above. I understand this is legally binding and takes effect as soon as I sign."
          />
          <Button
            label="Sign licence"
            disabled={!agreed || name.trim().length < 2}
            onPress={() => void sign()}
          />
          <Button label="Discard this version" variant="danger" onPress={() => void discard()} />
        </Card>
      ) : v?.signedAt ? (
        <Card>
          <Body>You signed this version.</Body>
          <Button label="Back to your licence" onPress={done} />
        </Card>
      ) : null}
    </Screen>
  );
}

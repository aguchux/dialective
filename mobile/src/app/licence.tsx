import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Line } from '@/components/Metric';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import {
  saveLicencePdf,
  shareCertificate,
  shareVerificationLink,
} from '@/features/licence/certificate';
import {
  licenceState,
  nudgeText,
  plural,
  versionStatusLabel,
} from '@/features/licence/licence-rules';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import {
  queryKeys,
  useLicenceEnabled,
  useLicenceReadiness,
  useLicenceVersions,
  usePublicSettings,
} from '@/lib/queries';
import type { VdclReadiness } from '@/lib/types';
import { space, useTheme } from '@/theme';

/**
 * The trainer's Voice Dataset Contributor Licence (VDCL).
 *
 * A signed licence covers exactly the recordings that existed when it was
 * signed (the manifest is frozen), so every new eligible recording sits
 * outside it until a new version is signed. This screen keeps that gap
 * visible and one tap from being closed. Signing binds straight away: the
 * system countersigns as soon as the trainer's signature lands.
 */
export default function LicenceScreen() {
  const t = useTheme();
  const settings = usePublicSettings();
  const enabled = useLicenceEnabled();
  const readiness = useLicenceReadiness(enabled);
  const versions = useLicenceVersions(enabled);
  const queryClient = useQueryClient();
  const { refetch: refetchReadiness } = readiness;
  const { refetch: refetchVersions } = versions;

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      void refetchReadiness();
      void refetchVersions();
    }, [enabled, refetchReadiness, refetchVersions]),
  );

  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.licence });
  const r = readiness.data;

  return (
    <Screen
      refreshing={readiness.isRefetching || versions.isRefetching}
      onRefresh={enabled ? refresh : undefined}
    >
      <SubHeader title="Voice licence" />
      <Body muted>
        Your Voice Dataset Contributor Licence says how organisations may use your recordings. It
        covers the recordings you have when you sign, so sign a new version whenever you have new
        ones.
      </Body>

      {!settings.isLoading && !enabled ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>Not open yet</Text>
          <Body muted>
            Contributor licensing opens soon. We will let you know when you can sign.
          </Body>
        </Card>
      ) : null}

      <ErrorBanner message={readiness.error ? errorMessage(readiness.error) : null} />
      {enabled && readiness.isLoading ? <Body muted>Checking your recordings…</Body> : null}

      {r ? <StatusCard r={r} /> : null}
      {r?.coverage.activeVersion && r.existingAgreement ? (
        <CertificateCard
          versionId={r.coverage.activeVersion.versionId}
          licenceKey={r.existingAgreement.licenceKey}
          version={r.coverage.activeVersion.version}
          countersignedAt={r.coverage.activeVersion.countersignedAt}
          recordingCount={r.coverage.activeVersion.recordingCount}
        />
      ) : null}

      {versions.data?.length ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>Versions</Text>
          {versions.data.map((v) => {
            const status = versionStatusLabel(v.status);
            return (
              <View key={v.versionId} style={{ gap: space.xs, paddingVertical: space.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Text style={{ flex: 1, color: t.ink, fontWeight: '800' }}>
                    Version {v.version}
                  </Text>
                  <Badge label={status.label} tone={status.tone} />
                </View>
                <Body muted>
                  {[
                    v.recordingCount !== null ? plural(v.recordingCount, 'recording') : null,
                    v.signedAt
                      ? `signed ${formatDate(v.signedAt)}`
                      : `started ${formatDate(v.createdAt)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Body>
                {v.rejectionReason ? <Body muted>Sent back: {v.rejectionReason}</Body> : null}
                {v.blockerMessage ? <Body muted>{v.blockerMessage}</Body> : null}
              </View>
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}

function StatusCard({ r }: { r: VdclReadiness }) {
  const t = useTheme();
  const state = licenceState(r);
  const inFlight = r.coverage.inFlightVersion;
  const heading = (text: string) => (
    <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>{text}</Text>
  );

  switch (state) {
    case 'current':
      return (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ flex: 1 }}>{heading('You are fully covered')}</View>
            <Badge label="In force" tone="good" />
          </View>
          <Body muted>Every eligible recording you have is covered by your licence.</Body>
        </Card>
      );
    case 'needs-update':
      return (
        <Card style={{ borderColor: t.accent }}>
          {heading(r.coverage.activeVersion ? 'Update your licence' : 'Sign your licence')}
          <Body>{nudgeText(r)}</Body>
          <Button
            label={r.coverage.activeVersion ? 'Update licence' : 'Create licence'}
            onPress={() => router.push('/licence-update')}
          />
        </Card>
      );
    case 'blocked':
      return (
        <Card style={{ borderColor: t.warning }}>
          {heading('Before you can sign')}
          <Body>{nudgeText(r)}</Body>
          {r.blockers.map((b) => (
            <View key={b.requirement} style={{ gap: space.xs }}>
              <Text style={{ color: t.ink, fontWeight: '800' }}>{b.requirement}</Text>
              <Body muted>{b.detail}</Body>
              {b.actionable && /identity/i.test(b.requirement) ? (
                <Button
                  label="Verify your identity"
                  variant="secondary"
                  onPress={() => router.push('/verify-identity')}
                />
              ) : null}
            </View>
          ))}
        </Card>
      );
    case 'in-flight':
      if (!inFlight) return null;
      return (
        <Card style={{ borderColor: t.accent }}>
          {heading(`Version ${inFlight.version}`)}
          {inFlight.status === 'PENDING_REVIEW' ? (
            <>
              <Body>Your new version is ready. Review what it covers and sign it.</Body>
              <Button
                label="Review and sign"
                onPress={() =>
                  router.push({
                    pathname: '/licence-sign',
                    params: { versionId: inFlight.versionId },
                  })
                }
              />
            </>
          ) : inFlight.status === 'PENDING_COUNTERSIGNATURE' ? (
            <Body muted>
              You signed this version. It is normally bound automatically within seconds; if not,
              Dialect Library will bind it by hand shortly.
            </Body>
          ) : (
            <Body muted>We are preparing this version. It will be ready to sign in a moment.</Body>
          )}
        </Card>
      );
    case 'withdrawn':
      return (
        <Card>
          {heading('Licence withdrawn')}
          <Body muted>
            You withdrew your licence. Contact support if you want to license your recordings again.
          </Body>
        </Card>
      );
    default:
      return (
        <Card>
          {heading('Nothing to license yet')}
          <Body muted>
            Once your recordings are scored, you can license them here. Keep training!
          </Body>
          <Button
            label="Start training"
            variant="secondary"
            onPress={() => router.push('/start-training')}
          />
        </Card>
      );
  }
}

function CertificateCard({
  versionId,
  licenceKey,
  version,
  countersignedAt,
  recordingCount,
}: {
  versionId: string;
  licenceKey: string;
  version: number;
  countersignedAt: string | null;
  recordingCount: number;
}) {
  const t = useTheme();
  const feedback = useFeedback();
  const [busy, setBusy] = useState<'png' | 'pdf' | 'link' | null>(null);

  async function run(kind: 'png' | 'pdf' | 'link', action: () => Promise<unknown>) {
    setBusy(kind);
    try {
      const shared = await action();
      if (shared === false) {
        feedback.info('Sharing is not available', 'This device cannot share files.');
      }
    } catch (err) {
      feedback.error('Could not get the document', err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>Your certificate</Text>
      <Line label="Licence" value={licenceKey} />
      <Line label="Version" value={String(version)} />
      <Line label="Recordings covered" value={recordingCount.toLocaleString()} />
      {countersignedAt ? <Line label="In force since" value={formatDate(countersignedAt)} /> : null}
      <Body muted>
        The certificate carries a QR code anyone can scan to confirm your licence is genuine. It
        never shows your recordings or personal details.
      </Body>
      <Button
        label="Share certificate"
        loading={busy === 'png'}
        disabled={busy !== null}
        onPress={() => void run('png', () => shareCertificate(versionId, licenceKey, version))}
      />
      <Button
        label="Share verification link"
        variant="secondary"
        loading={busy === 'link'}
        disabled={busy !== null}
        onPress={() => void run('link', () => shareVerificationLink(versionId))}
      />
      <Button
        label="Download licence (PDF)"
        variant="secondary"
        loading={busy === 'pdf'}
        disabled={busy !== null}
        onPress={() => void run('pdf', () => saveLicencePdf(versionId, licenceKey, version))}
      />
    </Card>
  );
}

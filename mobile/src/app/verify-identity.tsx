import { useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { AppState, Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate, humanizeEnum } from '@/lib/format';
import { queryKeys, useKycStatus, usePublicSettings } from '@/lib/queries';
import type { KycSession, KycStatus } from '@/lib/types';
import { useTheme } from '@/theme';

const COPY: Record<KycStatus, string> = {
  NOT_STARTED: 'Verify your identity with a photo of your ID and a quick selfie.',
  IN_PROGRESS:
    'Your verification is open. Finish it in the browser — if you closed it, start again below.',
  IN_REVIEW:
    'Your ID is under review by the Dialect Admin. If this is stuck, you can cancel it and try again.',
  APPROVED: "You're verified.",
  DECLINED: "Your last verification didn't go through. Try again below.",
  ABANDONED: "Your last verification wasn't finished. Start again below.",
  EXPIRED: 'Your last verification expired. Start again below.',
};

/** Deep link DLKYC's "Return to Dialect Library" button opens (api's kycCallbackUrl for source=app). */
const RETURN_URL = 'dialectlibrary://verify-identity';

/**
 * Identity verification (KYC), DLKYC only: the app sends `source: 'app'`, so
 * api always opens the self-hosted kyc.dialectlibrary.com capture app (never
 * Didit) and signs the app's deep link in as the return address. The capture
 * runs in an auth session, which closes itself when DLKYC sends the trainer
 * back. The result still comes from GET /kyc/status, refetched on return
 * and polled while a check is open.
 */
export default function VerifyIdentityScreen() {
  const t = useTheme();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const settings = usePublicSettings();
  const status = useKycStatus(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refetch } = status;

  // Coming back from the browser (or the app switcher) is the moment the
  // result may have changed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refetch();
        void refreshUser();
      }
    });
    return () => sub.remove();
  }, [refetch, refreshUser]);

  const kyc = status.data?.kycStatus ?? 'NOT_STARTED';
  const open = kyc === 'IN_PROGRESS' || kyc === 'IN_REVIEW';

  async function start(cancelFirst: boolean) {
    setError(null);
    if (cancelFirst) {
      const ok = await feedback.confirm({
        title: 'Cancel and start again?',
        message: 'Your open verification is cancelled and a new one starts.',
        tone: 'danger',
        icon: 'refresh-circle',
        confirmLabel: 'Cancel and retry',
        cancelLabel: 'Keep it',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      if (cancelFirst) await api.post('/kyc/cancel');
      const session = await api.post<KycSession>('/kyc/session', { source: 'app' });
      // The link carries a short-lived handoff token, so only ever open it
      // over https.
      if (!/^https:\/\//i.test(session.url)) {
        throw new Error('We could not start verification. Please try again.');
      }
      await WebBrowser.openAuthSessionAsync(session.url, RETURN_URL);
    } catch (err) {
      setError(errorMessage(err, 'We could not start verification. Please try again.'));
      feedback.error('Verification did not start', err);
    } finally {
      setBusy(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.kyc });
      void refreshUser();
    }
  }

  const minTokens = Number(settings.data?.kycMinWithdrawalTokens ?? 0);

  return (
    <Screen refreshing={status.isRefetching} onRefresh={() => void refetch()}>
      <SubHeader title="Identity verification" />

      <Card>
        <Badge
          label={humanizeEnum(kyc)}
          tone={kyc === 'APPROVED' ? 'good' : kyc === 'DECLINED' ? 'bad' : open ? 'accent' : 'warn'}
        />
        <Body>{COPY[kyc]}</Body>
        {kyc === 'APPROVED' && status.data?.kycVerifiedAt ? (
          <Body muted>Verified on {formatDate(status.data.kycVerifiedAt)}.</Body>
        ) : null}
        {settings.data?.isKycRequiredForWithdrawals ? (
          <Body muted>
            {minTokens > 0
              ? `Withdrawals of ${minTokens.toLocaleString('en-US')} DL or more need a verified identity.`
              : 'Withdrawals need a verified identity.'}
          </Body>
        ) : null}
      </Card>

      <ErrorBanner message={error} />

      {kyc !== 'APPROVED' ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>Before you start</Text>
          <Body muted>• Have your national ID, passport or driver’s licence ready.</Body>
          <Body muted>• Find good light; you’ll take a selfie to match the photo.</Body>
          <Body muted>
            • It opens in a secure browser and brings you back here when you finish.
          </Body>
          {open ? (
            <>
              {kyc === 'IN_PROGRESS' ? (
                <Button
                  label="Continue verification"
                  loading={busy}
                  onPress={() => void start(false)}
                />
              ) : null}
              <Button
                label="Cancel and retry verification"
                variant="secondary"
                disabled={busy}
                onPress={() => void start(true)}
              />
            </>
          ) : (
            <Button label="Verify now" loading={busy} onPress={() => void start(false)} />
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

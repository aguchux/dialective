import { useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { SubHeader } from '@/components/SubHeader';
import { Body, Button, Card, Checkbox, ErrorBanner, Field, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDl } from '@/lib/format';
import { useDashboard } from '@/lib/queries';
import type { OtpRequestResult } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * In-app account closure (the store-required "delete account" entry). It
 * deactivates the account and marks it CLOSED; by decision, nothing is
 * deleted and there is no purge job, so the copy must not promise removal. The
 * same api flow as the web Security page: POST /auth/me/close/otp sends a
 * code (SMS if the phone is verified, otherwise email), then
 * POST /auth/me/close with the code closes the account and revokes every
 * session. The device is then signed out locally.
 */
export default function DeleteAccountScreen() {
  const t = useTheme();
  const { user, endLocalSession } = useAuth();
  const dashboard = useDashboard();
  const [understood, setUnderstood] = useState(false);
  const [request, setRequest] = useState<OtpRequestResult | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const balance = Number(dashboard.data?.balance ?? 0) + Number(dashboard.data?.lockedBalance ?? 0);

  async function sendCode() {
    setError(null);
    setBusy(true);
    try {
      setRequest(await api.post<OtpRequestResult>('/auth/me/close/otp'));
      setCode('');
    } catch (err) {
      setError(errorMessage(err, 'Could not send a confirmation code.'));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!request) return;
    setError(null);
    if (!code.trim()) {
      setError('Enter the code we sent you.');
      return;
    }
    setBusy(true);
    try {
      await api.post<void>('/auth/me/close', {
        otpRequestId: request.otpRequestId,
        code: code.trim(),
      });
      await endLocalSession();
    } catch (err) {
      setError(errorMessage(err, 'Could not close your account.'));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <SubHeader title="Close account" />

      <Card style={{ borderColor: t.danger }}>
        <Body style={{ fontWeight: '800' }}>This can&apos;t be undone by you.</Body>
        <Body muted>Closing your account:</Body>
        <Body muted>• signs you out on every device immediately;</Body>
        <Body muted>• stops you signing in again with {user.email};</Body>
        <Body muted>• stops any further training, scoring and payouts;</Body>
        <Body muted>• deactivates the account and marks it closed.</Body>
        {balance > 0 ? (
          <Body style={{ color: t.danger, fontWeight: '700' }}>
            You still have {formatDl(balance)} in your wallet. Withdraw it on the website before
            closing your account.
          </Body>
        ) : null}
      </Card>

      <ErrorBanner message={error} />

      {!request ? (
        <>
          <Checkbox
            checked={understood}
            onChange={setUnderstood}
            label="I understand my account will be closed and I won't be able to use it again."
          />
          <Button
            label="Send confirmation code"
            variant="danger"
            disabled={!understood}
            loading={busy}
            onPress={() => void sendCode()}
          />
        </>
      ) : (
        <Card>
          <Body>
            We sent a confirmation code to your {user.phoneVerified ? 'phone and email' : 'email'}.
            Enter it to close your account.
          </Body>
          <Field
            label="Confirmation code"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={8}
          />
          <Button
            label="Close my account"
            variant="danger"
            loading={busy}
            onPress={() => void confirmDelete()}
          />
          <Button label="Send a new code" variant="ghost" onPress={() => void sendCode()} />
        </Card>
      )}
    </Screen>
  );
}

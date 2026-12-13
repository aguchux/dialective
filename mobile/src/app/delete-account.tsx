import { useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Body, Button, Card, Checkbox, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDl } from '@/lib/format';
import { useDashboard } from '@/lib/queries';
import type { OtpRequestResult } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * In-app account closure (the store-required "delete account" entry). It
 * deactivates the account and marks it CLOSED at once. Closing is also a
 * deletion request: the team deletes the account within 30 days with the admin
 * delete, as the public /account-deletion web page says. There is no automatic
 * purge job, so this screen's copy does not promise an immediate removal. The
 * same api flow as the web Security page, approved in the OTP pull-up sheet:
 * POST /auth/me/close/otp sends a code (always by email, and by SMS too when
 * the phone is verified), then POST /auth/me/close with the code closes the
 * account and revokes every session. The device is then signed out locally.
 */
export default function DeleteAccountScreen() {
  const t = useTheme();
  const feedback = useFeedback();
  const { user, endLocalSession } = useAuth();
  const dashboard = useDashboard();
  const [understood, setUnderstood] = useState(false);

  if (!user) return null;
  const balance = Number(dashboard.data?.balance ?? 0) + Number(dashboard.data?.lockedBalance ?? 0);

  async function closeAccount() {
    const closed = await feedback.otp({
      title: 'Close your account?',
      message: 'This signs you out everywhere and you won’t be able to sign in again.',
      icon: 'trash',
      tone: 'danger',
      sentTo: user?.phoneVerified ? 'your email and phone' : 'your email',
      confirmLabel: 'Close my account',
      request: () => api.post<OtpRequestResult>('/auth/me/close/otp'),
      verify: (code, otpRequestId) => api.post<void>('/auth/me/close', { otpRequestId, code }),
    });
    if (closed === null) return;
    feedback.info('Your account is closed', 'You have been signed out.');
    await endLocalSession();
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
            You still have {formatDl(balance)} in your wallet. Withdraw it (Wallet → Withdraw)
            before closing your account.
          </Body>
        ) : null}
      </Card>

      <Checkbox
        checked={understood}
        onChange={setUnderstood}
        label="I understand my account will be closed and I won't be able to use it again."
      />
      <Button
        label="Close my account"
        variant="destructive"
        disabled={!understood}
        onPress={() => void closeAccount()}
      />
    </Screen>
  );
}

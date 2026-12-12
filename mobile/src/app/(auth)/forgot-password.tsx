import { useState } from 'react';

import { Body, Button, ErrorBanner, Field, Screen, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

/**
 * Requests the reset email natively. The emailed link itself opens the web
 * app's /reset-password page, which owns the token-consume step.
 */
export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim()) {
      setError('Enter the email you signed up with.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post<void>(
        '/auth/password-reset/request',
        { email: email.trim().toLowerCase() },
        false,
      );
      setSent(true);
    } catch (err) {
      setError(errorMessage(err, 'Unable to send the reset email.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Title sub="We'll email you a link to choose a new password.">Reset your password</Title>
      <ErrorBanner message={error} />
      {sent ? (
        <Body>
          If an account exists for {email.trim().toLowerCase()}, a reset link is on its way. Open it
          on this phone to set a new password, then come back and sign in.
        </Body>
      ) : (
        <>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <Button label="Send reset link" onPress={() => void submit()} loading={busy} />
        </>
      )}
    </Screen>
  );
}

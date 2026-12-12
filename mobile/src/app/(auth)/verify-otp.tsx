import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { Body, Button, ErrorBanner, Field, Screen, Title } from '@/components/ui';
import { errorMessage } from '@/lib/errors';

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyOtpScreen() {
  const params = useLocalSearchParams<{ ticket: string; email?: string; purpose?: string }>();
  const { verifyOtp, resendOtp } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function submit(value = code) {
    if (!/^\d{6}$/.test(value)) {
      setError('Enter the 6-digit code.');
      return;
    }
    if (!params.ticket) {
      setError('This code request has expired. Go back and try again.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyOtp(params.ticket, value);
      // Guards in the root navigator move to onboarding or the app.
    } catch (err) {
      setError(errorMessage(err, 'That code did not work.'));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!params.ticket) return;
    setError(null);
    try {
      await resendOtp(params.ticket);
      setNotice('A new code is on its way.');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(errorMessage(err, 'Unable to resend the code.'));
    }
  }

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Title
        sub={`We sent a 6-digit code to ${params.email ?? 'your email'}. Enter it below to ${
          params.purpose === 'register' ? 'finish creating your account' : 'sign in'
        }.`}
      >
        Check your email
      </Title>
      <ErrorBanner message={error} />
      {notice ? <Body muted>{notice}</Body> : null}
      <Field
        label="Verification code"
        value={code}
        onChangeText={(value) => {
          const digits = value.replace(/\D/g, '').slice(0, 6);
          setCode(digits);
          if (digits.length === 6) void submit(digits);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }}
      />
      <Button label="Verify" onPress={() => void submit()} loading={busy} />
      <Button
        label={cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        variant="ghost"
        disabled={cooldown > 0}
        onPress={() => void resend()}
      />
    </Screen>
  );
}

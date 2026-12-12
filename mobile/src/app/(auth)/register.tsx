import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Button, Checkbox, ErrorBanner, Field, Screen, Title } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { openWeb } from '@/lib/links';
import { space, useTheme } from '@/theme';

// Same rule as services/api/src/common/password-strength.util.ts -- checked
// here only to save a round-trip; the api remains the enforcing side.
const PASSWORD_MIN_LENGTH = 12;
function passwordProblem(value: string): string | null {
  if (
    value.length >= PASSWORD_MIN_LENGTH &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value)
  ) {
    return null;
  }
  return `At least ${PASSWORD_MIN_LENGTH} characters, with an uppercase letter, a lowercase letter and a number.`;
}

export default function RegisterScreen() {
  const t = useTheme();
  const { register } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [touchedPassword, setTouchedPassword] = useState(false);

  const pwProblem = passwordProblem(password);

  async function submit() {
    setError(null);
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Fill in your name and email.');
      return;
    }
    if (pwProblem) {
      setTouchedPassword(true);
      setError(pwProblem);
      return;
    }
    if (!agreed) {
      setError('Accept the Terms of Use and Privacy Policy to continue.');
      return;
    }
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const pending = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        password,
        referralCode: referralCode.trim() || undefined,
      });
      router.replace({
        pathname: '/verify-otp',
        params: { ticket: pending.ticket, email: normalizedEmail, purpose: 'register' },
      });
    } catch (err) {
      setError(errorMessage(err, 'Unable to create your account.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Title sub="Record words and sentences in your dialect and earn Dial for every approved recording.">
        Create your account
      </Title>
      <ErrorBanner message={error} />
      <Field
        label="First name"
        value={firstName}
        onChangeText={setFirstName}
        autoComplete="given-name"
        textContentType="givenName"
      />
      <Field
        label="Last name"
        value={lastName}
        onChangeText={setLastName}
        autoComplete="family-name"
        textContentType="familyName"
      />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        onBlur={() => setTouchedPassword(true)}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters, mixed case and a number.`}
        error={touchedPassword && password ? pwProblem : null}
      />
      <Field
        label="Referral code (optional)"
        value={referralCode}
        onChangeText={setReferralCode}
        autoCapitalize="characters"
      />
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label={
          <Text style={[styles.text, { color: t.ink }]}>
            I agree to the{' '}
            <Text style={[styles.link, { color: t.accent }]} onPress={() => void openWeb('/terms')}>
              Terms of Use
            </Text>{' '}
            and{' '}
            <Text
              style={[styles.link, { color: t.accent }]}
              onPress={() => void openWeb('/privacy')}
            >
              Privacy Policy
            </Text>
            .
          </Text>
        }
      />
      <Button label="Create account" onPress={() => void submit()} loading={busy} />
      <Pressable onPress={() => router.back()} accessibilityRole="link">
        <Text style={[styles.back, { color: t.accent }]}>I already have an account</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 15, lineHeight: 22 },
  link: { fontWeight: '800', textDecorationLine: 'underline' },
  back: { fontSize: 15, fontWeight: '800', textAlign: 'center', paddingVertical: space.sm },
});

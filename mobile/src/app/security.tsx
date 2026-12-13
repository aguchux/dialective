import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { SubHeader } from '@/components/SubHeader';
import { SwitchRow } from '@/components/SwitchRow';
import { Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { api, getRefreshToken } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { passwordProblem } from '@/lib/password';
import type { PublicUser } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * Password, two-step sign-in and account closure. Changing the password
 * keeps this device signed in (its refresh token is sent as
 * currentRefreshToken) and signs out every other session.
 */
export default function SecurityScreen() {
  const t = useTheme();
  const { user, applyUser } = useAuth();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwDone, setPwDone] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  const [tfError, setTfError] = useState<string | null>(null);
  const [tfBusy, setTfBusy] = useState(false);

  if (!user) return null;

  async function changePassword() {
    setPwError(null);
    setPwDone(false);
    const problem = passwordProblem(next);
    if (!current) return setPwError('Enter your current password.');
    if (problem) return setPwError(problem);
    if (next !== confirm) return setPwError('The new passwords do not match.');
    setPwBusy(true);
    try {
      await api.post<void>('/auth/change-password', {
        currentPassword: current,
        newPassword: next,
        currentRefreshToken: getRefreshToken() ?? undefined,
      });
      setCurrent('');
      setNext('');
      setConfirm('');
      setPwDone(true);
    } catch (err) {
      setPwError(errorMessage(err, 'Unable to change your password.'));
    } finally {
      setPwBusy(false);
    }
  }

  async function setTwoFactor(change: { emailEnabled?: boolean; smsEnabled?: boolean }) {
    setTfError(null);
    setTfBusy(true);
    try {
      applyUser(await api.patch<PublicUser>('/auth/me/two-factor', change));
    } catch (err) {
      setTfError(errorMessage(err));
    } finally {
      setTfBusy(false);
    }
  }

  return (
    <Screen>
      <SubHeader title="Security" />

      <Card>
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>Change password</Text>
        <ErrorBanner message={pwError} />
        {pwDone ? (
          <Body style={{ color: t.success, fontWeight: '700' }}>
            Password changed. Other devices have been signed out.
          </Body>
        ) : null}
        <Field
          label="Current password"
          value={current}
          onChangeText={setCurrent}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
        />
        <Field
          label="New password"
          value={next}
          onChangeText={setNext}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          hint="At least 12 characters, mixed case and a number."
        />
        <Field
          label="Confirm new password"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button label="Change password" onPress={() => void changePassword()} loading={pwBusy} />
      </Card>

      <Card>
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>Two-step sign-in</Text>
        <Body muted>Ask for a one-time code after your password when you sign in.</Body>
        <ErrorBanner message={tfError} />
        <SwitchRow
          label="Code by email"
          value={user.twoFactorEmailEnabled}
          onChange={(v) => void setTwoFactor({ emailEnabled: v })}
          disabled={tfBusy}
        />
        <SwitchRow
          label="Code by SMS"
          hint={user.phoneVerified ? undefined : 'Verify your phone number first.'}
          value={user.twoFactorSmsEnabled}
          onChange={(v) => void setTwoFactor({ smsEnabled: v })}
          disabled={tfBusy || (!user.phoneVerified && !user.twoFactorSmsEnabled)}
        />
      </Card>

      <Card style={{ borderColor: t.danger }}>
        <Text style={{ color: t.danger, fontSize: 18, fontWeight: '900' }}>Close account</Text>
        <Body muted>
          Close and deactivate your Dialect Library account. You will be signed out everywhere and
          won&apos;t be able to sign in again.
        </Body>
        <Button
          label="Close my account"
          variant="danger"
          icon={<Ionicons name="trash" size={18} color={t.danger} />}
          onPress={() => router.push('/delete-account')}
        />
      </Card>
    </Screen>
  );
}

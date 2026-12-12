import { useCallback, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { SubHeader } from '@/components/SubHeader';
import { Chips } from '@/components/ListControls';
import { Badge, Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { WhatsappPeerVerify } from '@/features/phone/WhatsappPeerVerify';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useIntegrations } from '@/lib/queries';
import type { OtpRequestResult, PublicUser } from '@/lib/types';
import { useTheme } from '@/theme';

/** Light client-side check; api validates the number properly (libphonenumber). */
function looksLikeE164(value: string) {
  return /^\+[1-9]\d{6,14}$/.test(value);
}

type Method = 'sms' | 'whatsapp';

/**
 * Add or change the phone number and verify it, the same two ways as the
 * web "Verify mobile" dialog (the check P2P trading relies on):
 * - SMS code: POST /auth/phone/otp, then POST /auth/phone/verify. The code
 *   is bound to the number it was sent to.
 * - WhatsApp peer verification, offered when that integration is enabled.
 */
export default function PhoneScreen() {
  const t = useTheme();
  const { user, applyUser, refreshUser } = useAuth();
  const integrations = useIntegrations();
  const whatsapp = integrations.data?.find((i) => i.slug === 'whatsapp-validator');
  const [method, setMethod] = useState<Method>('sms');
  const onPeerVerified = useCallback(() => void refreshUser(), [refreshUser]);
  const [phone, setPhone] = useState(user?.phoneNumber ?? '');
  const [request, setRequest] = useState<{ id: string; phone: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const normalized = phone.replace(/[\s()-]/g, '');

  async function sendCode() {
    setError(null);
    setDone(false);
    if (!looksLikeE164(normalized)) {
      setError('Enter your number in international format, starting with + and your country code.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post<OtpRequestResult>('/auth/phone/otp', {
        phoneNumber: normalized,
      });
      setRequest({ id: result.otpRequestId, phone: normalized });
      setCode('');
    } catch (err) {
      setError(errorMessage(err, 'We could not send a code. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!request) return;
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    try {
      const next = await api.post<PublicUser>('/auth/phone/verify', {
        phoneNumber: request.phone,
        otpRequestId: request.id,
        code,
      });
      applyUser(next);
      setRequest(null);
      setCode('');
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, 'That code did not work. Check it and try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <SubHeader title="Phone number" />

      <Card>
        <Body muted>Current number</Body>
        <Body style={{ fontSize: 18, fontWeight: '800' }}>{user.phoneNumber ?? 'None yet'}</Body>
        {user.phoneNumber ? (
          <Badge
            label={user.phoneVerified ? 'Verified' : 'Not verified'}
            tone={user.phoneVerified ? 'good' : 'warn'}
          />
        ) : null}
        <Body muted>
          A verified phone is needed for withdrawals, SMS sign-in codes and some account changes.
        </Body>
      </Card>

      {whatsapp ? (
        <Chips
          options={[
            { key: 'sms', label: 'SMS code' },
            { key: 'whatsapp', label: 'WhatsApp peer check' },
          ]}
          value={method}
          onChange={setMethod}
        />
      ) : null}

      {method === 'whatsapp' && whatsapp ? (
        <WhatsappPeerVerify
          initialPhone={user.phoneNumber ?? ''}
          fee={whatsapp.feeTokenAmount}
          onVerified={onPeerVerified}
        />
      ) : null}

      {method === 'sms' ? <ErrorBanner message={error} /> : null}
      {method === 'sms' && done ? (
        <Body style={{ color: t.success, fontWeight: '700' }}>Your phone number is verified.</Body>
      ) : null}

      {method !== 'sms' ? null : !request ? (
        <Card>
          <Field
            label={user.phoneNumber ? 'New phone number' : 'Phone number'}
            value={phone}
            onChangeText={setPhone}
            placeholder="+2348012345678"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            hint="Include + and your country code."
          />
          <Button label="Send verification code" onPress={() => void sendCode()} loading={busy} />
        </Card>
      ) : (
        <Card>
          <Body>
            We sent a 6-digit code to {request.phone} by SMS or WhatsApp. It expires in 10 minutes.
          </Body>
          <Field
            label="Verification code"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
          />
          <Button label="Verify" onPress={() => void verify()} loading={busy} />
          <Button label="Send a new code" variant="secondary" onPress={() => void sendCode()} />
          <Button label="Change number" variant="ghost" onPress={() => setRequest(null)} />
        </Card>
      )}

      {method === 'sms' && whatsapp ? (
        <Body muted>Not receiving codes? Use the WhatsApp peer check instead.</Body>
      ) : null}
    </Screen>
  );
}

import { useCallback, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Chips } from '@/components/ListControls';
import { Badge, Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { WhatsappPeerVerify } from '@/features/phone/WhatsappPeerVerify';
import { api } from '@/lib/api';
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
  const feedback = useFeedback();
  const { user, applyUser, refreshUser } = useAuth();
  const integrations = useIntegrations();
  const whatsapp = integrations.data?.find((i) => i.slug === 'whatsapp-validator');
  const [method, setMethod] = useState<Method>('sms');
  const onPeerVerified = useCallback(() => void refreshUser(), [refreshUser]);
  const [phone, setPhone] = useState(user?.phoneNumber ?? '');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!user) return null;
  const normalized = phone.replace(/[\s()-]/g, '');

  // The code goes to the phone itself (that is what proves ownership); it
  // is entered in the shared pull-up code sheet.
  async function verifyBySms() {
    setError(null);
    setDone(false);
    if (!looksLikeE164(normalized)) {
      setError('Enter your number in international format, starting with + and your country code.');
      return;
    }
    const next = await feedback.otp({
      title: 'Verify your phone',
      icon: 'chatbubble-ellipses',
      sentTo: `${normalized} by SMS or WhatsApp`,
      confirmLabel: 'Verify number',
      request: () => api.post<OtpRequestResult>('/auth/phone/otp', { phoneNumber: normalized }),
      verify: (code, otpRequestId) =>
        api.post<PublicUser>('/auth/phone/verify', {
          phoneNumber: normalized,
          otpRequestId,
          code,
        }),
      successToast: 'Phone number verified',
    });
    if (!next) return;
    applyUser(next);
    setDone(true);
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

      {method === 'sms' ? (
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
          <Button label="Send verification code" onPress={() => void verifyBySms()} />
        </Card>
      ) : null}

      {method === 'sms' && whatsapp ? (
        <Body muted>Not receiving codes? Use the WhatsApp peer check instead.</Body>
      ) : null}
    </Screen>
  );
}

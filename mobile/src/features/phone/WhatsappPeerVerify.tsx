import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, ErrorBanner, Field } from '../../components/ui';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { formatDl } from '../../lib/format';
import { queryKeys, useWhatsappRequest } from '../../lib/queries';
import type { WhatsappRequestCreated } from '../../lib/types';
import { radius, space, useTheme } from '../../theme';

function looksLikeE164(value: string) {
  return /^\+[1-9]\d{6,14}$/.test(value);
}

/**
 * WhatsApp peer verification, the same flow as the web "Verify mobile"
 * dialog: the trainer gets a one-time code, a subscribed member claims the
 * request and messages them on WhatsApp, the trainer sends the code back,
 * and the member enters it. The fee is charged only when that succeeds.
 * The code is shown once (only its hash is stored); a lost code is replaced
 * with "Generate a new code".
 */
export function WhatsappPeerVerify({
  initialPhone,
  fee,
  onVerified,
}: {
  initialPhone: string;
  fee: string | null | undefined;
  onVerified: () => void;
}) {
  const t = useTheme();
  const queryClient = useQueryClient();
  const request = useWhatsappRequest(true);
  const [phone, setPhone] = useState(initialPhone);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const announced = useRef(false);

  const current = request.data;
  const active = current && (current.status === 'PENDING' || current.status === 'CLAIMED');

  // The peer's action doesn't touch this client's cache: refresh the user
  // once when the poll sees the request flip to VERIFIED.
  useEffect(() => {
    if (current?.status === 'VERIFIED' && !announced.current) {
      announced.current = true;
      onVerified();
    }
  }, [current?.status, onVerified]);

  async function run(action: () => Promise<void>, fallback: string) {
    setError(null);
    setBusy(true);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: queryKeys.whatsapp });
    } catch (err) {
      setError(errorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  const create = () => {
    const normalized = phone.replace(/[\s()-]/g, '');
    if (!looksLikeE164(normalized)) {
      setError('Enter your number in international format, starting with + and your country code.');
      return;
    }
    void run(async () => {
      const created = await api.post<WhatsappRequestCreated>('/whatsapp-validator/requests', {
        phoneNumber: normalized,
      });
      setCode(created.code);
    }, 'We could not create the request.');
  };

  const regenerate = () =>
    void run(async () => {
      const next = await api.post<{ requestId: string; code: string }>(
        '/whatsapp-validator/requests/mine/regenerate',
      );
      setCode(next.code);
    }, 'We could not generate a new code.');

  const release = () =>
    void run(async () => {
      await api.post('/whatsapp-validator/requests/mine/release-claim');
    }, 'We could not release the request.');

  const cancel = () =>
    void run(async () => {
      await api.post('/whatsapp-validator/requests/mine/cancel');
      setCode(null);
    }, 'We could not cancel the request.');

  if (current?.status === 'VERIFIED') {
    return (
      <Card>
        <Text style={{ color: t.success, fontWeight: '900', fontSize: 16 }}>
          ✓ Verified by WhatsApp
        </Text>
        <Body muted>{current.phoneNumber} is now your verified number.</Body>
      </Card>
    );
  }

  if (!active) {
    return (
      <Card>
        <Field
          label="WhatsApp number"
          value={phone}
          onChangeText={setPhone}
          placeholder="+2348012345678"
          keyboardType="phone-pad"
          autoComplete="tel"
          hint="The number you use on WhatsApp, with + and your country code."
        />
        <View style={[styles.warn, { borderColor: t.warning, backgroundColor: t.surfaceMuted }]}>
          <Body>
            {fee && Number(fee) > 0
              ? `${formatDl(fee)} will be charged from your balance once a peer verifies your code.`
              : 'A peer will verify your code. There is no fee right now.'}
          </Body>
        </View>
        {current && (current.status === 'REJECTED' || current.status === 'EXPIRED') ? (
          <Body muted>Your last request was {current.status.toLowerCase()}. Start a new one.</Body>
        ) : null}
        <ErrorBanner message={error} />
        <Button label="Confirm and show code" loading={busy} onPress={create} />
      </Card>
    );
  }

  const validator = [current.validatorFirstName, current.validatorLastName]
    .filter(Boolean)
    .join(' ');
  const digits = current.validatorPhoneNumber?.replace(/\D/g, '') ?? '';

  return (
    <Card>
      {code ? (
        <View style={[styles.codeBox, { backgroundColor: t.accentSoft }]}>
          <Text style={[styles.code, { color: t.accent }]} selectable>
            {code}
          </Text>
          <Body muted>Your code. Keep it private until the member messages you.</Body>
        </View>
      ) : (
        <Body muted>
          For your security the code is shown only once. If you no longer have it, generate a new
          one.
        </Body>
      )}

      {current.status === 'PENDING' ? (
        <Body>
          Your request is in the queue. A subscribed member will claim it and message you on
          WhatsApp at {current.phoneNumber} asking for this code.
        </Body>
      ) : (
        <>
          <Body>
            A member has claimed your request. Only trust a message from this exact name and number:
          </Body>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>
            {validator || 'Member'} · {current.validatorPhoneNumber}
          </Text>
          {digits ? (
            <Button
              label="Open this chat in WhatsApp"
              variant="secondary"
              onPress={() => void Linking.openURL(`https://wa.me/${digits}`)}
            />
          ) : null}
        </>
      )}

      <ErrorBanner message={error} />
      <Button
        label={code ? 'Generate a different code' : 'Generate new code'}
        variant="secondary"
        disabled={busy}
        onPress={regenerate}
      />
      {current.status === 'CLAIMED' ? (
        <Button
          label="Release to another validator"
          variant="secondary"
          disabled={busy}
          onPress={release}
        />
      ) : null}
      <Button label="Cancel request" variant="danger" disabled={busy} onPress={cancel} />
    </Card>
  );
}

const styles = StyleSheet.create({
  warn: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
  codeBox: { borderRadius: radius.md, padding: space.lg, alignItems: 'center', gap: space.xs },
  code: { fontSize: 34, fontWeight: '900', letterSpacing: 6 },
});

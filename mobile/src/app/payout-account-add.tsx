import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Chips } from '@/components/ListControls';
import { SelectField } from '@/components/SelectField';
import { SubHeader } from '@/components/SubHeader';
import { Body, Button, Card, Checkbox, ErrorBanner, Field, Screen } from '@/components/ui';
import {
  FLUTTERWAVE_COUNTRIES,
  MOBILE_MONEY_NETWORKS,
  allowedStablecoinPairs,
  availableMethods,
  createBody,
  formProblem,
  otpBody,
  type PayoutForm,
  type PayoutMethod,
  type StablecoinAsset,
  type StablecoinNetwork,
} from '@/features/payouts/payout-rules';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { queryKeys, usePayoutAccounts, usePublicSettings } from '@/lib/queries';
import type { Bank, Country, OtpRequestResult, PayoutAccount } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

type Step = 'method' | 'details' | 'otp' | 'done';

/**
 * Add a payout method in four steps, like the web wizard: country and
 * method, the account details, a 6-digit code bound to exactly those
 * details (POST /payout-accounts/setup/otp), then save. For a Flutterwave
 * bank account the api confirms the account with the bank on save and
 * returns the holder's name.
 */
export default function AddPayoutAccountScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const settings = usePublicSettings();
  const existing = usePayoutAccounts();
  const countries = useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: () => api.get<Country[]>('/geo/countries', undefined, false),
    staleTime: 60 * 60_000,
  });

  const userCountry = countries.data?.find((c) => c.id === user?.countryId)?.code ?? '';
  const [country, setCountry] = useState<string | null>(null);
  const countryCode = country ?? userCountry;
  const countryRow = countries.data?.find((c) => c.code === countryCode);

  const [step, setStep] = useState<Step>('method');
  const [method, setMethod] = useState<PayoutMethod | null>(null);
  const [bankCode, setBankCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [network, setNetwork] = useState('');
  const [momoNumber, setMomoNumber] = useState(user?.phoneNumber ?? '');
  const [asset, setAsset] = useState<StablecoinAsset>('USDT');
  const [chain, setChain] = useState<StablecoinNetwork | ''>('');
  const [address, setAddress] = useState('');
  const [makeDefault, setMakeDefault] = useState(false);
  const [otp, setOtp] = useState<{ id: string; seconds: number } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<PayoutAccount | null>(null);

  const banks = useQuery({
    queryKey: ['banks', countryCode],
    queryFn: () => api.get<Bank[]>(`/banks/${countryCode}`),
    enabled: method === 'fw-bank' && !!countryCode,
    staleTime: 60 * 60_000,
  });

  const options = availableMethods(countryCode || null, settings.data);
  const pairs = allowedStablecoinPairs(settings.data);
  const assets = (Object.keys(pairs) as StablecoinAsset[]).filter((a) => pairs[a].length);
  const chains = pairs[asset] ?? [];
  const firstAccount = (existing.data ?? []).length === 0;

  const form: PayoutForm | null = method
    ? {
        method,
        country: countryCode,
        currency:
          FLUTTERWAVE_COUNTRIES[countryCode] && method.startsWith('fw-')
            ? FLUTTERWAVE_COUNTRIES[countryCode]
            : (countryRow?.currencyCode ?? ''),
        bankCode,
        bankName,
        accountNumber,
        mobileMoneyNetwork: network,
        mobileMoneyNumber: momoNumber,
        stablecoinAsset: asset,
        stablecoinNetwork: chain || undefined,
        walletAddress: address,
      }
    : null;

  async function requestCode() {
    if (!form) return;
    const problem = formProblem(form);
    if (problem) {
      setError(problem);
      return;
    }
    if (method !== 'crypto' && form.currency.length !== 3) {
      setError('We could not work out the currency for this country.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await api.post<OtpRequestResult>('/payout-accounts/setup/otp', otpBody(form));
      setOtp({ id: result.otpRequestId, seconds: result.expiresInSeconds });
      setCode('');
      setStep('otp');
    } catch (err) {
      setError(errorMessage(err, 'We could not send a code.'));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!form || !otp) return;
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const account = await api.post<PayoutAccount>(
        '/payout-accounts',
        createBody(form, { otpRequestId: otp.id, code }, makeDefault || firstAccount),
      );
      setSaved(account);
      setStep('done');
      void queryClient.invalidateQueries({ queryKey: queryKeys.payoutAccounts });
    } catch (err) {
      setError(errorMessage(err, 'We could not save this account.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <SubHeader title="Add payout method" />
      <ErrorBanner message={error} />

      {step === 'method' ? (
        <>
          <Card>
            <SelectField
              label="Country"
              value={countryCode}
              onChange={(v) => {
                setCountry(v);
                setMethod(null);
                setBankCode('');
              }}
              options={(countries.data ?? []).map((c) => ({ value: c.code, label: c.name }))}
              placeholder={countries.isLoading ? 'Loading…' : 'Choose your country'}
              searchable
            />
          </Card>
          {countryCode && options.length === 0 && settings.data ? (
            <Body muted>No payout method is available for this country right now.</Body>
          ) : null}
          {options.map((option) => {
            const selected = option.method === method;
            return (
              <Pressable
                key={option.method}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setMethod(option.method)}
                style={[
                  styles.option,
                  {
                    backgroundColor: t.surface,
                    borderColor: selected ? t.accent : t.line,
                    borderWidth: selected ? 2 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={
                    option.method === 'crypto'
                      ? 'logo-usd'
                      : option.method.endsWith('momo')
                        ? 'phone-portrait'
                        : 'business'
                  }
                  size={24}
                  color={t.accent}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.ink, fontSize: 16, fontWeight: '800' }}>
                    {option.title}
                  </Text>
                  <Text style={{ color: t.muted, fontSize: 13 }}>{option.text}</Text>
                </View>
                {selected ? <Ionicons name="checkmark-circle" size={22} color={t.accent} /> : null}
              </Pressable>
            );
          })}
          <Button
            label="Continue"
            disabled={!method || !countryCode}
            onPress={() => {
              setError(null);
              setStep('details');
            }}
          />
        </>
      ) : null}

      {step === 'details' && method ? (
        <Card>
          {method === 'fw-bank' ? (
            <>
              <SelectField
                label="Bank"
                value={bankCode}
                onChange={setBankCode}
                options={(banks.data ?? []).map((b) => ({ value: b.code, label: b.name }))}
                placeholder={banks.isLoading ? 'Loading banks…' : 'Choose your bank'}
                searchable
              />
              {banks.error ? <ErrorBanner message={errorMessage(banks.error)} /> : null}
              <Field
                label="Account number"
                value={accountNumber}
                onChangeText={(v) => setAccountNumber(v.replace(/\D/g, ''))}
                keyboardType="number-pad"
                hint="We confirm the account holder's name with your bank when you save."
              />
            </>
          ) : null}

          {method === 'manual-bank' ? (
            <>
              <Field
                label="Bank name"
                value={bankName}
                onChangeText={setBankName}
                maxLength={120}
              />
              <Field
                label="Account number"
                value={accountNumber}
                onChangeText={setAccountNumber}
                autoCapitalize="characters"
                hint="Account number or IBAN. Payouts are sent manually, so check it carefully."
              />
            </>
          ) : null}

          {method === 'fw-momo' || method === 'manual-momo' ? (
            <>
              {method === 'fw-momo' ? (
                <View style={{ gap: space.xs }}>
                  <Text style={{ color: t.ink, fontWeight: '700' }}>Network</Text>
                  <Chips
                    options={MOBILE_MONEY_NETWORKS.map((n) => ({ key: n, label: n }))}
                    value={network}
                    onChange={setNetwork}
                  />
                </View>
              ) : (
                <Field
                  label="Mobile money provider"
                  value={network}
                  onChangeText={setNetwork}
                  placeholder="e.g. MTN MoMo, Orange Money, M-Pesa"
                />
              )}
              <Field
                label="Mobile money number"
                value={momoNumber}
                onChangeText={setMomoNumber}
                keyboardType="phone-pad"
                hint="The number registered to your mobile money wallet."
              />
            </>
          ) : null}

          {method === 'crypto' ? (
            <>
              <View style={{ gap: space.xs }}>
                <Text style={{ color: t.ink, fontWeight: '700' }}>Coin</Text>
                <Chips
                  options={assets.map((a) => ({ key: a, label: a }))}
                  value={asset}
                  onChange={(a) => {
                    setAsset(a);
                    setChain('');
                  }}
                />
              </View>
              <View style={{ gap: space.xs }}>
                <Text style={{ color: t.ink, fontWeight: '700' }}>Network</Text>
                <Chips
                  options={chains.map((c) => ({ key: c, label: c }))}
                  value={chain}
                  onChange={setChain}
                />
              </View>
              <Field
                label="Wallet address"
                value={address}
                onChangeText={setAddress}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={[styles.warn, { borderColor: t.warning }]}>
                <Body>
                  Double-check this address and network. Coins sent on the wrong network are lost,
                  and the address is locked once confirmed.
                </Body>
              </View>
            </>
          ) : null}

          {!firstAccount ? (
            <Checkbox
              checked={makeDefault}
              onChange={setMakeDefault}
              label="Make this my default"
            />
          ) : null}
          <Button
            label="Send confirmation code"
            loading={busy}
            onPress={() => void requestCode()}
          />
          <Button label="Back" variant="ghost" onPress={() => setStep('method')} />
        </Card>
      ) : null}

      {step === 'otp' && otp ? (
        <Card>
          <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>
            Confirm this account
          </Text>
          <Body muted>
            We sent a 6-digit code to confirm and save this account. It expires in{' '}
            {Math.round(otp.seconds / 60)} minutes.
          </Body>
          <Field
            label="Code"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
          />
          <Button label="Save payout account" loading={busy} onPress={() => void save()} />
          <Button
            label="Send a new code"
            variant="secondary"
            disabled={busy}
            onPress={() => void requestCode()}
          />
          <Button label="Edit details" variant="ghost" onPress={() => setStep('details')} />
        </Card>
      ) : null}

      {step === 'done' && saved ? (
        <Card>
          <Text style={{ color: t.success, fontSize: 18, fontWeight: '900' }}>✓ Account saved</Text>
          {saved.accountName ? <Body>Account holder: {saved.accountName}</Body> : null}
          {saved.verificationStatus !== 'VERIFIED' ? (
            <Body muted>It will be checked when your first withdrawal to it is processed.</Body>
          ) : null}
          <Button label="Done" onPress={() => router.back()} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.md,
    padding: space.md,
  },
  warn: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
});

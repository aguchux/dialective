import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { SelectField } from '@/components/SelectField';
import { SubHeader } from '@/components/SubHeader';
import { SwitchRow } from '@/components/SwitchRow';
import { Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Country, Dialect, DialectVariant, Gender, PublicUser } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * Edit the trainer profile with PATCH /auth/me: name, gender, countries,
 * dialect and subdialect, and notification preferences. The same rules as
 * the web ProfileView apply server-side (country and dialect change
 * together, a subdialect is required with a dialect).
 */
export default function ProfileEditScreen() {
  const t = useTheme();
  const { user, applyUser } = useAuth();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [gender, setGender] = useState<Gender | ''>(user?.gender ?? '');
  const [originCountryId, setOriginCountryId] = useState(user?.originCountryId ?? '');
  const [countryId, setCountryId] = useState(user?.countryId ?? '');
  const [dialectId, setDialectId] = useState(user?.dialectId ?? '');
  const [dialectVariantId, setDialectVariantId] = useState(user?.dialectVariantId ?? '');
  const [prefs, setPrefs] = useState({
    emailNotificationsEnabled: user?.emailNotificationsEnabled ?? true,
    smsNotificationsEnabled: user?.smsNotificationsEnabled ?? true,
    courseNotificationsEnabled: user?.courseNotificationsEnabled ?? true,
    blogNewsNotificationsEnabled: user?.blogNewsNotificationsEnabled ?? true,
    marketingNotificationsEnabled: user?.marketingNotificationsEnabled ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const countries = useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: () => api.get<Country[]>('/geo/countries', undefined, false),
    staleTime: 60 * 60_000,
  });
  const dialects = useQuery({
    queryKey: ['geo', 'countries', countryId, 'dialects'],
    queryFn: () => api.get<Dialect[]>(`/geo/countries/${countryId}/dialects`, undefined, false),
    enabled: !!countryId,
  });
  const variants = useQuery({
    queryKey: ['geo', 'dialects', dialectId, 'variants'],
    queryFn: () =>
      api.get<DialectVariant[]>(`/geo/dialects/${dialectId}/variants`, undefined, false),
    enabled: !!dialectId,
  });

  if (!user) return null;

  const selectedVariantId =
    variants.data && !variants.data.some((v) => v.id === dialectVariantId) ? '' : dialectVariantId;
  const countryOptions = (countries.data ?? []).map((c) => ({ value: c.id, label: c.name }));
  const dialectChanged =
    countryId !== (user.countryId ?? '') ||
    dialectId !== (user.dialectId ?? '') ||
    selectedVariantId !== (user.dialectVariantId ?? '');

  async function save() {
    setError(null);
    setSaved(false);
    if (!firstName.trim() || !lastName.trim()) {
      setError('Enter your first and last name.');
      return;
    }
    if (dialectChanged && (!countryId || !dialectId || !selectedVariantId)) {
      setError('Choose a training country, dialect and subdialect.');
      return;
    }
    setBusy(true);
    try {
      const next = await api.patch<PublicUser>('/auth/me', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ...(gender ? { gender } : {}),
        ...(originCountryId && originCountryId !== user!.originCountryId
          ? { originCountryId }
          : {}),
        ...(dialectChanged ? { countryId, dialectId, dialectVariantId: selectedVariantId } : {}),
        ...prefs,
      });
      applyUser(next);
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err, 'Unable to save your profile.'));
    } finally {
      setBusy(false);
    }
  }

  const pref = (key: keyof typeof prefs) => (value: boolean) =>
    setPrefs((p) => ({ ...p, [key]: value }));

  return (
    <Screen>
      <SubHeader title="Edit profile" />
      <ErrorBanner message={error} />
      {saved ? <Body style={{ color: t.success, fontWeight: '700' }}>Profile saved.</Body> : null}

      <Card>
        <Field label="First name" value={firstName} onChangeText={setFirstName} maxLength={80} />
        <Field label="Last name" value={lastName} onChangeText={setLastName} maxLength={80} />
        <SelectField
          label="Gender"
          value={gender}
          onChange={(v) => setGender(v as Gender)}
          searchable={false}
          options={[
            { value: 'FEMALE', label: 'Female' },
            { value: 'MALE', label: 'Male' },
          ]}
          placeholder="Select your gender"
        />
        <Field
          label="Email"
          value={user.email}
          editable={false}
          hint="Email can't be changed here."
        />
      </Card>

      <Card>
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>Dialect</Text>
        <Body muted>
          Changing your training dialect applies to your next recordings. Past recordings keep their
          dialect.
        </Body>
        <SelectField
          label="Country of origin"
          value={originCountryId}
          onChange={setOriginCountryId}
          options={countryOptions}
          placeholder={countries.isLoading ? 'Loading countries…' : 'Select a country'}
          disabled={countries.isLoading}
        />
        <SelectField
          label="Training country"
          value={countryId}
          onChange={(v) => {
            setCountryId(v);
            setDialectId('');
            setDialectVariantId('');
          }}
          options={countryOptions}
          placeholder={countries.isLoading ? 'Loading countries…' : 'Select a country'}
          disabled={countries.isLoading}
        />
        <SelectField
          label="Dialect"
          value={dialectId}
          onChange={(v) => {
            setDialectId(v);
            setDialectVariantId('');
          }}
          options={(dialects.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
          placeholder={
            !countryId
              ? 'Choose a training country first'
              : dialects.isLoading
                ? 'Loading dialects…'
                : 'Select a dialect'
          }
          disabled={!countryId || dialects.isLoading}
        />
        {dialectId ? (
          <SelectField
            label="Subdialect"
            value={selectedVariantId}
            onChange={setDialectVariantId}
            options={(variants.data ?? []).map((v) => ({ value: v.id, label: v.name }))}
            placeholder={variants.isLoading ? 'Loading subdialects…' : 'Select a subdialect'}
            disabled={variants.isLoading}
          />
        ) : null}
      </Card>

      <Card>
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>Notifications</Text>
        <SwitchRow
          label="Email"
          hint="Account and training emails"
          value={prefs.emailNotificationsEnabled}
          onChange={pref('emailNotificationsEnabled')}
        />
        <SwitchRow
          label="SMS"
          hint="Text messages to your verified phone"
          value={prefs.smsNotificationsEnabled}
          onChange={pref('smsNotificationsEnabled')}
        />
        <SwitchRow
          label="New courses"
          value={prefs.courseNotificationsEnabled}
          onChange={pref('courseNotificationsEnabled')}
        />
        <SwitchRow
          label="Blog and news"
          value={prefs.blogNewsNotificationsEnabled}
          onChange={pref('blogNewsNotificationsEnabled')}
        />
        <SwitchRow
          label="Offers and promotions"
          value={prefs.marketingNotificationsEnabled}
          onChange={pref('marketingNotificationsEnabled')}
        />
      </Card>

      <Button label="Save changes" onPress={() => void save()} loading={busy} />
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

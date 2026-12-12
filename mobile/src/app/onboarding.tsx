import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { SelectField } from '@/components/SelectField';
import { Body, Button, ErrorBanner, Field, Screen, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Country, Dialect, DialectVariant, Gender, PublicUser } from '@/lib/types';

/**
 * Same fields and rules as frontend/app/onboarding/page.tsx; api computes
 * onboardingComplete (origin + training country + active dialect + active
 * subdialect + name). Identity verification, when an admin requires it, is
 * finished later from the web Profile page.
 */
export default function OnboardingScreen() {
  const { user, refreshUser, signOut } = useAuth();
  const needsName = !user?.firstName || !user?.lastName;
  const needsGender = !user?.gender;

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [gender, setGender] = useState<Gender | ''>(user?.gender ?? '');
  const [originCountryId, setOriginCountryId] = useState(user?.originCountryId ?? '');
  const [countryId, setCountryId] = useState(user?.countryId ?? '');
  const [dialectId, setDialectId] = useState(user?.dialectId ?? '');
  const [dialectVariantId, setDialectVariantId] = useState(user?.dialectVariantId ?? '');
  const [error, setError] = useState<string | null>(null);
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

  // A saved subdialect that is no longer offered for this dialect counts as
  // unselected (variants are per dialect; an admin may also deactivate one).
  const selectedVariantId =
    variants.data && !variants.data.some((v) => v.id === dialectVariantId) ? '' : dialectVariantId;

  const countryOptions = (countries.data ?? []).map((c) => ({ value: c.id, label: c.name }));

  async function submit() {
    setError(null);
    if (needsName && (!firstName.trim() || !lastName.trim())) {
      setError('Enter your first and last name to continue.');
      return;
    }
    if (needsGender && !gender) {
      setError('Select your gender to continue.');
      return;
    }
    if (!originCountryId || !countryId || !dialectId) {
      setError('Choose your country of origin, training country, and dialect to continue.');
      return;
    }
    if (!selectedVariantId) {
      setError('Choose a subdialect to continue.');
      return;
    }
    setBusy(true);
    try {
      const profile = await api.patch<PublicUser>('/auth/me', {
        originCountryId,
        countryId,
        dialectId,
        dialectVariantId: selectedVariantId,
        ...(needsName ? { firstName: firstName.trim(), lastName: lastName.trim() } : {}),
        ...(needsGender && gender ? { gender } : {}),
      });
      if (!profile.onboardingComplete) {
        setError('That dialect or subdialect is not open for training right now. Choose another.');
        return;
      }
      await refreshUser(); // flips the root guard to the app
    } catch (err) {
      setError(errorMessage(err, 'Unable to save your profile.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title sub="Tell us where you're from and which dialect you speak fluently. You'll record in this dialect.">
        Set up your profile
      </Title>
      <ErrorBanner message={error} />
      {needsName ? (
        <>
          <Field label="First name" value={firstName} onChangeText={setFirstName} />
          <Field label="Last name" value={lastName} onChangeText={setLastName} />
        </>
      ) : null}
      {needsGender ? (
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
      ) : null}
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
        label="Dialect to train"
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
      {countries.isError ? <Body muted>{errorMessage(countries.error)}</Body> : null}
      <Button label="Continue" onPress={() => void submit()} loading={busy} />
      <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}

import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { SelectField } from '@/components/SelectField';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Body, Button, Card, ErrorBanner, Field, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Country, Gender, PublicUser } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * Edit the trainer's personal details with PATCH /auth/me: name, gender
 * and country of origin. The training dialect and notification
 * preferences have their own screens (/dialect, /notification-settings).
 */
export default function ProfileEditScreen() {
  const t = useTheme();
  const { user, applyUser } = useAuth();
  const feedback = useFeedback();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [gender, setGender] = useState<Gender | ''>(user?.gender ?? '');
  const [originCountryId, setOriginCountryId] = useState(user?.originCountryId ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const countries = useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: () => api.get<Country[]>('/geo/countries', undefined, false),
    staleTime: 60 * 60_000,
  });

  if (!user) return null;

  async function save() {
    setError(null);
    setSaved(false);
    if (!firstName.trim() || !lastName.trim()) {
      setError('Enter your first and last name.');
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
      });
      applyUser(next);
      setSaved(true);
      feedback.success('Profile saved');
    } catch (err) {
      setError(errorMessage(err, 'Unable to save your profile.'));
      feedback.error('Profile not saved', err);
    } finally {
      setBusy(false);
    }
  }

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
        <SelectField
          label="Country of origin"
          value={originCountryId}
          onChange={setOriginCountryId}
          options={(countries.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          placeholder={countries.isLoading ? 'Loading countries…' : 'Select a country'}
          disabled={countries.isLoading}
        />
        <Field
          label="Email"
          value={user.email}
          editable={false}
          hint="Email can't be changed here."
        />
      </Card>

      <Button label="Save changes" onPress={() => void save()} loading={busy} />
      <Button
        label="Change training dialect"
        variant="secondary"
        onPress={() => router.push('/dialect')}
      />
      <Button
        label="Notification settings"
        variant="secondary"
        onPress={() => router.push('/notification-settings')}
      />
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

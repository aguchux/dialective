import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { SelectField } from '@/components/SelectField';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import type { Country, Dialect, DialectVariant, PublicUser } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * Change the default training dialect and subdialect (PATCH /auth/me).
 * Same rule as the web profile, enforced by the api: the training country,
 * dialect and subdialect change together.
 */
export default function DialectScreen() {
  const t = useTheme();
  const { user, applyUser } = useAuth();
  const feedback = useFeedback();
  const [countryId, setCountryId] = useState(user?.countryId ?? '');
  const [dialectId, setDialectId] = useState(user?.dialectId ?? '');
  const [dialectVariantId, setDialectVariantId] = useState(user?.dialectVariantId ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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
  const changed =
    countryId !== (user.countryId ?? '') ||
    dialectId !== (user.dialectId ?? '') ||
    selectedVariantId !== (user.dialectVariantId ?? '');
  const currentDialect = dialects.data?.find((d) => d.id === user.dialectId)?.name;
  const currentVariant = variants.data?.find((v) => v.id === user.dialectVariantId)?.name;

  async function save() {
    setError(null);
    setSaved(false);
    if (!countryId || !dialectId || !selectedVariantId) {
      setError('Choose a training country, dialect and subdialect.');
      return;
    }
    const ok = await feedback.confirm({
      title: 'Change your training dialect?',
      message:
        'New tasks will be in this dialect. Recordings you already made keep their original dialect.',
      icon: 'language',
      confirmLabel: 'Change dialect',
      successToast: 'Training dialect changed',
      onConfirm: async () => {
        const next = await api.patch<PublicUser>('/auth/me', {
          countryId,
          dialectId,
          dialectVariantId: selectedVariantId,
        });
        applyUser(next);
      },
    });
    if (ok) setSaved(true);
  }

  return (
    <Screen>
      <SubHeader title="Training dialect" />
      <Card>
        <Body muted>Current</Body>
        <Body style={{ fontSize: 18, fontWeight: '800' }}>
          {currentDialect ?? user.dialectTag ?? 'Not set'}
          {currentVariant || user.dialectVariantTag
            ? ` · ${currentVariant ?? user.dialectVariantTag}`
            : ''}
        </Body>
        <Badge label="Used for every new recording" tone="accent" />
        <Body muted>
          Changing it applies to your next recordings. Past recordings keep their dialect. Only pick
          a dialect you speak fluently — recordings are checked by other native speakers.
        </Body>
      </Card>

      <ErrorBanner message={error} />
      {saved && !changed ? (
        <Body style={{ color: t.success, fontWeight: '700' }}>Your training dialect is saved.</Body>
      ) : null}

      <Card>
        <SelectField
          label="Training country"
          value={countryId}
          onChange={(v) => {
            setCountryId(v);
            setDialectId('');
            setDialectVariantId('');
          }}
          options={(countries.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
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
        <Button label="Save dialect" disabled={!changed} onPress={() => void save()} />
      </Card>
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

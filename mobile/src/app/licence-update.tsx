import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SubHeader } from '@/components/SubHeader';
import { Body, Button, Card, Checkbox, ErrorBanner, Screen } from '@/components/ui';
import {
  CONSENT_WORDING_VERSION,
  PURPOSES,
  TERMS_VERSION,
  carriedPurposes,
  plural,
  type PurposeCard,
} from '@/features/licence/licence-rules';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { queryKeys, useLicenceReadiness, useLicenceReview } from '@/lib/queries';
import type { VdclDraftResult, VdclPurpose } from '@/lib/types';
import { space, useTheme } from '@/theme';

/**
 * Step 1 of a new licence version: choose the uses. Each use is its own
 * choice (no "accept all"), and sensitive ones are listed apart. An update
 * starts from what the current version granted. Continuing compiles a new
 * version over every eligible recording, then opens it for signing.
 */
export default function LicenceUpdateScreen() {
  const t = useTheme();
  const queryClient = useQueryClient();
  const readiness = useLicenceReadiness();
  const active = readiness.data?.coverage.activeVersion ?? null;
  const inFlight = readiness.data?.coverage.inFlightVersion ?? null;
  const previous = useLicenceReview(active?.versionId);

  // null = untouched, so the selection follows the current version's grants
  // once they load, without copying server data into state in an effect.
  const [picked, setPicked] = useState<VdclPurpose[] | null>(null);
  const selected = picked ?? carriedPurposes(previous.data?.purposes.map((p) => p.purpose));
  const [expanded, setExpanded] = useState<VdclPurpose | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(purpose: VdclPurpose) {
    setPicked(
      selected.includes(purpose) ? selected.filter((p) => p !== purpose) : [...selected, purpose],
    );
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const draft = await api.post<VdclDraftResult>('/vdcl/drafts', {
        purposes: selected,
        wordingVersion: CONSENT_WORDING_VERSION,
        termsVersion: TERMS_VERSION,
        locale: Intl.DateTimeFormat().resolvedOptions().locale,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.licence });
      router.replace({ pathname: '/licence-sign', params: { versionId: draft.versionId } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const renderCard = (card: PurposeCard) => (
    <Card key={card.purpose} style={{ gap: space.sm }}>
      <Checkbox
        checked={selected.includes(card.purpose)}
        onChange={() => toggle(card.purpose)}
        label={
          <View style={{ gap: 2 }}>
            <Text style={{ color: t.ink, fontWeight: '800' }}>{card.title}</Text>
            <Body muted>{card.summary}</Body>
          </View>
        }
      />
      <Pressable
        onPress={() => setExpanded(expanded === card.purpose ? null : card.purpose)}
        hitSlop={8}
      >
        <Text style={{ color: t.accent, fontWeight: '700' }}>
          {expanded === card.purpose ? 'Show less' : 'Learn more'}
        </Text>
      </Pressable>
      {expanded === card.purpose ? <Body muted>{card.learnMore}</Body> : null}
    </Card>
  );

  if (inFlight) {
    return (
      <Screen>
        <SubHeader title="Update licence" />
        <Card>
          <Body>Version {inFlight.version} is already in progress. Finish it first.</Body>
          <Button
            label="Open version"
            onPress={() =>
              router.replace({
                pathname: '/licence-sign',
                params: { versionId: inFlight.versionId },
              })
            }
          />
        </Card>
      </Screen>
    );
  }

  const uncovered = readiness.data?.coverage.uncoveredCount ?? 0;

  return (
    <Screen>
      <SubHeader title={active ? 'Update licence' : 'Create licence'} />
      <Body muted>
        {active
          ? `This creates version ${active.version + 1}. It covers everything in version ${active.version} plus ${plural(uncovered, 'new recording')}. Version ${active.version} stays in force until you sign.`
          : `Your licence will cover ${plural(uncovered, 'eligible recording')}.`}
      </Body>
      <Body muted>
        Choose how organisations may use your recordings. Voice cloning is never allowed.
      </Body>

      {PURPOSES.filter((p) => !p.sensitive).map(renderCard)}
      <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900', marginTop: space.sm }}>
        Sensitive uses
      </Text>
      <Body muted>Each of these is optional. Leave them unticked if you are unsure.</Body>
      {PURPOSES.filter((p) => p.sensitive).map(renderCard)}

      <ErrorBanner message={error} />
      <Button
        label={
          selected.length === 0
            ? 'Choose at least one use'
            : `Continue with ${plural(selected.length, 'use')}`
        }
        disabled={selected.length === 0}
        loading={busy}
        onPress={() => void create()}
      />
      <Body muted>You will review everything before you sign.</Body>
    </Screen>
  );
}

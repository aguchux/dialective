import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { Body, Button, Card } from '@/components/ui';
import { useLicenceEnabled, useLicenceReadiness } from '@/lib/queries';
import { space, useTheme } from '@/theme';

import { licenceState, needsAttention, nudgeText } from './licence-rules';

const RECHECK_MS = 2 * 60_000;

/**
 * Keeps asking the trainer to bring their licence up to date while
 * recordings sit outside it. Rendered on Home and Trainings; hidden when
 * licensing is off or everything is covered.
 */
export function LicenceNudge() {
  const t = useTheme();
  const enabled = useLicenceEnabled();
  const readiness = useLicenceReadiness(enabled);
  const { refetch, dataUpdatedAt } = readiness;

  // Re-check on focus (new recordings get scored between visits), but not
  // more than every couple of minutes: the check scans every recording.
  useFocusEffect(
    useCallback(() => {
      if (enabled && dataUpdatedAt && Date.now() - dataUpdatedAt > RECHECK_MS) void refetch();
    }, [enabled, dataUpdatedAt, refetch]),
  );

  const r = readiness.data;
  if (!enabled || !r || !needsAttention(r)) return null;
  const signNow = licenceState(r) === 'in-flight';

  return (
    <Card style={{ borderColor: t.accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Ionicons name="document-text" size={20} color={t.accent} />
        <Text style={{ flex: 1, color: t.ink, fontSize: 16, fontWeight: '900' }}>
          {signNow ? 'Sign your licence' : 'Update your voice licence'}
        </Text>
      </View>
      <Body>{nudgeText(r)}</Body>
      <Button
        label={signNow ? 'Review and sign' : 'Update licence'}
        onPress={() => router.push('/licence')}
      />
    </Card>
  );
}

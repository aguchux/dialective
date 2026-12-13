import { useState } from 'react';
import { Text } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useFeedback } from '@/components/feedback';
import { SubHeader } from '@/components/SubHeader';
import { Body, Card, Checkbox, ErrorBanner, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { PublicUser } from '@/lib/types';
import { useTheme } from '@/theme';

type PrefKey =
  | 'emailNotificationsEnabled'
  | 'smsNotificationsEnabled'
  | 'courseNotificationsEnabled'
  | 'blogNewsNotificationsEnabled'
  | 'marketingNotificationsEnabled';

const GROUPS: { title: string; items: { key: PrefKey; label: string; hint: string }[] }[] = [
  {
    title: 'How we reach you',
    items: [
      {
        key: 'emailNotificationsEnabled',
        label: 'Email',
        hint: 'Account, training and wallet emails',
      },
      {
        key: 'smsNotificationsEnabled',
        label: 'SMS',
        hint: 'Text messages to your verified phone',
      },
    ],
  },
  {
    title: 'What we tell you about',
    items: [
      { key: 'courseNotificationsEnabled', label: 'New courses', hint: 'When a course is added' },
      {
        key: 'blogNewsNotificationsEnabled',
        label: 'Blog and news',
        hint: 'Platform news and new posts',
      },
      {
        key: 'marketingNotificationsEnabled',
        label: 'Offers and promotions',
        hint: 'Bonuses, campaigns and partner offers',
      },
    ],
  },
];

/**
 * Notification preferences as a checklist. Each tick saves straight away
 * (PATCH /auth/me with just that field) and rolls back if the save fails.
 * Security codes are always sent, whatever is ticked here.
 */
export default function NotificationSettingsScreen() {
  const t = useTheme();
  const { user, applyUser } = useAuth();
  const feedback = useFeedback();
  const [pending, setPending] = useState<PrefKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<Partial<Record<PrefKey, boolean>>>({});

  if (!user) return null;

  async function toggle(key: PrefKey, next: boolean) {
    setError(null);
    setPending(key);
    setOptimistic((o) => ({ ...o, [key]: next }));
    try {
      const updated = await api.patch<PublicUser>('/auth/me', { [key]: next });
      applyUser(updated);
    } catch (err) {
      setError(errorMessage(err, 'Unable to save that setting.'));
      feedback.error('Setting not saved', err);
    } finally {
      setOptimistic((o) => {
        const { [key]: _done, ...rest } = o;
        return rest;
      });
      setPending(null);
    }
  }

  return (
    <Screen>
      <SubHeader title="Notifications" />
      <Body muted>
        Choose what we send you. Security codes for sign-in and payouts are always sent.
      </Body>
      <ErrorBanner message={error} />
      {GROUPS.map((group) => (
        <Card key={group.title}>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>{group.title}</Text>
          {group.items.map((item) => (
            <Checkbox
              key={item.key}
              checked={optimistic[item.key] ?? user[item.key]}
              onChange={(next) => {
                if (!pending) void toggle(item.key, next);
              }}
              label={
                <>
                  <Text style={{ color: t.ink, fontSize: 15, fontWeight: '800' }}>
                    {item.label}
                  </Text>
                  <Text style={{ color: t.muted, fontSize: 13 }}>
                    {item.key === 'smsNotificationsEnabled' && !user.phoneVerified
                      ? 'Verify your phone to receive SMS'
                      : item.hint}
                  </Text>
                </>
              }
            />
          ))}
        </Card>
      ))}
    </Screen>
  );
}

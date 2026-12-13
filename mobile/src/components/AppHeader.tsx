import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../auth/AuthProvider';
import { useUnreadCount } from '../lib/queries';
import type { PublicUser } from '../lib/types';
import { BackButton } from './SubHeader';
import { space, useTheme } from '../theme';

/** Initials for the avatar fallback: first + last name, else the email's first letter. */
export function initialsOf(user: Pick<PublicUser, 'firstName' | 'lastName' | 'email'>) {
  const parts = [user.firstName, user.lastName].filter((p): p is string => !!p?.trim());
  if (parts.length)
    return parts
      .map((p) => p.trim()[0]!.toUpperCase())
      .join('')
      .slice(0, 2);
  return (user.email[0] ?? '?').toUpperCase();
}

export function Avatar({ user, size = 40 }: { user: PublicUser | null; size?: number }) {
  const t = useTheme();
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (user?.avatarUrl) {
    return (
      <Image
        source={{ uri: user.avatarUrl }}
        style={[style, { backgroundColor: t.surfaceMuted }]}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[style, styles.fallback, { backgroundColor: t.accentSoft }]}>
      <Text style={{ color: t.accent, fontWeight: '900', fontSize: size * 0.38 }}>
        {user ? initialsOf(user) : ''}
      </Text>
    </View>
  );
}

/**
 * Top bar of every main screen: a back arrow (except on Home), the title; the notification bell
 * (with the unread count) and then the trainer's avatar on the right.
 */
export function AppHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = useTheme();
  const { user } = useAuth();
  const unread = useUnreadCount().data ?? 0;
  // Home is the root; every other main screen gets a way back.
  const home = usePathname() === '/';

  return (
    <View style={styles.row}>
      {home ? null : <BackButton />}
      <View style={{ flex: 1, gap: 2 }}>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: t.muted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        <Text style={[styles.title, { color: t.ink }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onPress={() => router.push('/notifications')}
        hitSlop={8}
        style={({ pressed }) => [
          styles.bell,
          { backgroundColor: t.surface, borderColor: t.line, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Ionicons name="notifications-outline" size={22} color={t.ink} />
        {unread > 0 ? (
          <View style={[styles.badge, { backgroundColor: t.danger, borderColor: t.bg }]}>
            <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Your profile"
        onPress={() => router.navigate('/profile')}
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Avatar user={user} size={42} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontSize: 26, fontWeight: '900' },
  subtitle: { fontSize: 14, fontWeight: '600' },
  bell: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
});

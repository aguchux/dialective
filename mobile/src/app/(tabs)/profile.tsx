import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AppHeader, Avatar } from '@/components/AppHeader';
import { useFeedback } from '@/components/feedback';
import { useLauncherClearance } from '@/components/launcher';
import { Badge, Body, Button, Card, ErrorBanner, Screen } from '@/components/ui';
import { needsAttention } from '@/features/licence/licence-rules';
import { pickAndUploadAvatar, removeAvatar } from '@/features/profile/avatar';
import { webUrl } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import { humanizeEnum } from '@/lib/format';
import { openWeb } from '@/lib/links';
import { useLicenceEnabled, useLicenceReadiness } from '@/lib/queries';
import { radius, space, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function ProfileScreen() {
  const t = useTheme();
  const feedback = useFeedback();
  const clearance = useLauncherClearance();
  const { user, applyUser, signOut } = useAuth();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const licenceEnabled = useLicenceEnabled();
  const licence = useLicenceReadiness(licenceEnabled).data;
  const licenceSub = !licence
    ? 'Voice Dataset Contributor Licence'
    : needsAttention(licence)
      ? 'Needs updating'
      : licence.coverage.activeVersion
        ? `Version ${licence.coverage.activeVersion.version} · in force`
        : 'Voice Dataset Contributor Licence';
  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;

  async function changePhoto() {
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const next = await pickAndUploadAvatar();
      if (next) {
        applyUser(next);
        feedback.success('Profile photo updated');
      }
    } catch (err) {
      setPhotoError(errorMessage(err));
      feedback.error('Could not update your photo', err);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function photoMenu() {
    if (!user?.avatarUrl) {
      void changePhoto();
      return;
    }
    const choice = await feedback.choose({
      title: 'Profile photo',
      options: [
        { key: 'change', label: 'Choose a new photo', icon: 'images' },
        { key: 'remove', label: 'Remove photo', icon: 'trash', tone: 'danger' },
      ],
    });
    if (choice === 'change') void changePhoto();
    if (choice === 'remove') {
      await feedback.confirm({
        title: 'Remove your photo?',
        message: 'Your initials will show instead until you add a new one.',
        tone: 'danger',
        icon: 'trash',
        confirmLabel: 'Remove photo',
        successToast: 'Profile photo removed',
        onConfirm: async () => applyUser(await removeAvatar()),
      });
    }
  }

  return (
    <Screen contentStyle={{ paddingBottom: clearance }}>
      <AppHeader title="Profile" />

      <Card style={{ alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={user.avatarUrl ? 'Change profile photo' : 'Add a profile photo'}
          onPress={() => void photoMenu()}
          disabled={photoBusy}
        >
          <Avatar user={user} size={96} />
          <View style={[styles.camera, { backgroundColor: t.accent, borderColor: t.surface }]}>
            {photoBusy ? (
              <ActivityIndicator size="small" color={t.onAccent} />
            ) : (
              <Ionicons name="camera" size={16} color={t.onAccent} />
            )}
          </View>
        </Pressable>
        <Text style={[styles.name, { color: t.ink }]}>{name}</Text>
        <Body muted>{user.email}</Body>
        <View style={styles.badges}>
          {user.dialectTag ? (
            <Badge
              label={`${user.dialectTag}${user.dialectVariantTag ? ` / ${user.dialectVariantTag}` : ''}`}
              tone="accent"
            />
          ) : null}
          <Badge
            label={user.phoneVerified ? 'Phone verified' : 'Phone not verified'}
            tone={user.phoneVerified ? 'good' : 'warn'}
          />
          <Badge
            label={`ID: ${humanizeEnum(user.kycStatus || 'NOT_STARTED')}`}
            tone={user.kycStatus === 'APPROVED' ? 'good' : 'neutral'}
          />
        </View>
        <ErrorBanner message={photoError} />
      </Card>

      <Card style={{ padding: 0, gap: 0 }}>
        <Row
          icon="create"
          label="Edit profile"
          sub="Name, gender, country of origin"
          href="/profile-edit"
        />
        <Row
          icon="language"
          label="Training dialect"
          sub={
            user.dialectTag
              ? `${user.dialectTag}${user.dialectVariantTag ? ` / ${user.dialectVariantTag}` : ''}`
              : 'Choose your dialect and subdialect'
          }
          href="/dialect"
        />
        <Row
          icon="call"
          label="Phone number"
          sub={
            user.phoneNumber
              ? `${user.phoneNumber}${user.phoneVerified ? '' : ' · not verified'}`
              : 'Add and verify your number'
          }
          href="/phone"
        />
        <Row
          icon="finger-print"
          label="Identity verification"
          sub={humanizeEnum(user.kycStatus || 'NOT_STARTED')}
          href="/verify-identity"
        />
        {licenceEnabled ? (
          <Row icon="document-text" label="Voice licence" sub={licenceSub} href="/licence" />
        ) : null}
        <Row
          icon="card"
          label="Payout accounts"
          sub="Bank, mobile money or USDT wallet"
          href="/payout-accounts"
        />
        <Row
          icon="shield-checkmark"
          label="Security"
          sub="Password, two-step sign-in, close account"
          href="/security"
        />
        <Row icon="notifications" label="Notifications" sub="Your inbox" href="/notifications" />
        <Row
          icon="options"
          label="Notification settings"
          sub="Email, SMS, courses, news, offers"
          href="/notification-settings"
          last
        />
      </Card>

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Invite friends</Text>
        <Body muted>
          Share your referral code. You earn a bonus when the people you invite take part.
        </Body>
        <Text style={[styles.code, { color: t.accent }]} selectable>
          {user.referralCode}
        </Text>
        <Button
          label="Share invite link"
          variant="secondary"
          onPress={() =>
            void Share.share({
              message: `Join me on Dialect Library and earn by recording your dialect: ${webUrl(
                `/register?ref=${encodeURIComponent(user.referralCode)}`,
              )}`,
            })
          }
        />
      </Card>

      <Card style={{ padding: 0, gap: 0 }}>
        <WebRow icon="school" label="Learning Center" path="/learn" />
        <WebRow icon="help-buoy" label="Help & FAQ" path="/faq" last />
      </Card>

      <Button
        label="Sign out"
        variant="danger"
        onPress={() =>
          void feedback.confirm({
            title: 'Sign out?',
            message:
              'You stay signed in on this phone until you sign out. You can sign back in at any time.',
            tone: 'danger',
            icon: 'log-out',
            confirmLabel: 'Sign out',
            onConfirm: signOut,
          })
        }
      />
      <Text style={[styles.version, { color: t.muted }]}>
        Version {Constants.expoConfig?.version ?? '1.0.0'}
      </Text>
    </Screen>
  );
}

function Row({
  icon,
  label,
  sub,
  href,
  last,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  href: Href;
  last?: boolean;
}) {
  return (
    <MenuRow icon={icon} label={label} sub={sub} onPress={() => router.push(href)} last={last} />
  );
}

function WebRow({
  icon,
  label,
  path,
  last,
}: {
  icon: IconName;
  label: string;
  path: string;
  last?: boolean;
}) {
  return (
    <MenuRow
      icon={icon}
      label={label}
      onPress={() => void openWeb(path)}
      trailing="open-outline"
      last={last}
    />
  );
}

function MenuRow({
  icon,
  label,
  sub,
  onPress,
  trailing = 'chevron-forward',
  last,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  onPress: () => void;
  trailing?: IconName;
  last?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line },
        pressed && { backgroundColor: t.surfaceMuted },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: t.accentSoft }]}>
        <Ionicons name={icon} size={18} color={t.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: t.ink }]}>{label}</Text>
        {sub ? (
          <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <Ionicons name={trailing} size={18} color={t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 18, fontWeight: '900' },
  name: { fontSize: 22, fontWeight: '900', textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  code: { fontSize: 22, fontWeight: '900', letterSpacing: 2 },
  version: { textAlign: 'center', fontSize: 12 },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontSize: 16, fontWeight: '800' },
});

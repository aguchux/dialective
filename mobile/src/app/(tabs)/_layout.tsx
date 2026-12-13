import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import {
  RingLauncher,
  useLauncherBottom,
  type IconName,
  type RingItem,
} from '@/components/launcher';
import { webUrl } from '@/lib/config';
import { openWeb } from '@/lib/links';
import { usePublicSettings, useUnreadCount } from '@/lib/queries';
import { radius, space, useTheme } from '@/theme';

/**
 * Home, Trainings, Recordings, Earnings, Wallet and Profile, with no tab bar: one
 * centre launcher floats over every screen (same design as CrowdCTV). A tap
 * opens a ring of everything the app does (spin it for more); a long press
 * offers the quick ways to start.
 *
 * Markets and P2P are deliberately not in the app.
 */
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      // Back (arrow or Android button) retraces the tabs visited, then Home.
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.bg },
        animation: 'shift',
      }}
      tabBar={(props) => <AppLauncher {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="training" />
      <Tabs.Screen name="recordings" />
      <Tabs.Screen name="earnings" />
      <Tabs.Screen name="wallet" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function QuickAction({
  icon,
  title,
  text,
  onPress,
  disabled,
}: {
  icon: IconName;
  title: string;
  text: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.qa,
        { backgroundColor: t.surface, borderColor: t.line },
        disabled ? { opacity: 0.5 } : pressed ? { opacity: 0.85 } : null,
      ]}
    >
      <View style={[styles.qaIcon, { backgroundColor: t.accent }]}>
        <Ionicons name={icon} color={t.onAccent} size={24} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.qaTitle, { color: t.ink }]}>{title}</Text>
        <Text style={[styles.qaText, { color: t.muted }]}>{text}</Text>
      </View>
    </Pressable>
  );
}

function AppLauncher({ state, navigateToTab }: BottomTabBarProps) {
  const { user } = useAuth();
  const unread = useUnreadCount().data ?? 0;
  const settings = usePublicSettings().data;
  const conversationsOn = !!settings?.domainConversationTaskEnabled;
  const validationOn =
    !!settings?.dialectValidationTaskEnabled &&
    Number(settings?.dialectValidationPayoutTokens ?? 0) > 0;
  const bottom = useLauncherBottom();
  const [open, setOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  const current = state.routes[state.index]?.name;

  const tab = (name: string) => () => {
    const route = state.routes.find((r) => r.name === name);
    if (route && route.name !== current) navigateToTab(route.key);
  };
  const train = () => router.push('/train');
  const startTraining = () => router.push('/start-training');
  const invite = () => {
    if (!user) return;
    void Share.share({
      message: `Join me on Dialect Library and earn by recording your dialect: ${webUrl(
        `/register?ref=${encodeURIComponent(user.referralCode)}`,
      )}`,
    });
  };
  const fromQuick = (go: () => void) => () => {
    setQuick(false);
    go();
  };

  // Start something first, then your work and money, then you.
  const items: RingItem[] = [
    {
      key: 'train',
      icon: 'mic',
      label: 'Train',
      run: startTraining,
      tone: 'primary',
      disabled: user?.onAuditHold,
    },
    {
      key: 'trainings',
      icon: 'bar-chart',
      label: 'Trainings',
      run: tab('training'),
      active: current === 'training',
    },
    { key: 'home', icon: 'home', label: 'Home', run: tab('index'), active: current === 'index' },
    {
      key: 'recordings',
      icon: 'play-circle',
      label: 'Recordings',
      run: tab('recordings'),
      active: current === 'recordings',
    },
    { key: 'scores', icon: 'ribbon', label: 'Scores', run: () => router.push('/scores') },
    {
      key: 'earnings',
      icon: 'trending-up',
      label: 'Earnings',
      run: tab('earnings'),
      active: current === 'earnings',
    },
    { key: 'tokens', icon: 'stats-chart', label: 'Tokens', run: () => router.push('/tokens') },
    {
      key: 'wallet',
      icon: 'wallet',
      label: 'Wallet',
      run: tab('wallet'),
      active: current === 'wallet',
    },
    {
      key: 'payouts',
      icon: 'card',
      label: 'Payouts',
      run: () => router.push('/payout-accounts'),
    },
    {
      key: 'alerts',
      icon: 'notifications',
      label: 'Alerts',
      run: () => router.push('/notifications'),
      badge: unread,
    },
    {
      key: 'profile',
      icon: 'person',
      label: 'Profile',
      run: tab('profile'),
      active: current === 'profile',
    },
    { key: 'edit', icon: 'create', label: 'Edit profile', run: () => router.push('/profile-edit') },
    { key: 'dialect', icon: 'language', label: 'Dialect', run: () => router.push('/dialect') },
    {
      key: 'phone',
      icon: 'call',
      label: user?.phoneVerified ? 'Phone' : 'Verify phone',
      run: () => router.push('/phone'),
    },
    {
      key: 'kyc',
      icon: 'finger-print',
      label: user?.kycStatus === 'APPROVED' ? 'ID verified' : 'Verify ID',
      run: () => router.push('/verify-identity'),
    },
    {
      key: 'prefs',
      icon: 'options',
      label: 'Settings',
      run: () => router.push('/notification-settings'),
    },
    { key: 'invite', icon: 'gift', label: 'Invite', run: invite },
    {
      key: 'security',
      icon: 'shield-checkmark',
      label: 'Security',
      run: () => router.push('/security'),
    },
    { key: 'learn', icon: 'school', label: 'Learn', run: () => void openWeb('/learn') },
    { key: 'help', icon: 'help-buoy', label: 'Help', run: () => void openWeb('/faq') },
  ];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {quick && (
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={() => setQuick(false)}
          accessibilityLabel="Close"
        >
          <View style={[styles.quick, { bottom: bottom + 110 }]}>
            <Text style={styles.quickTitle}>Quick start</Text>
            <QuickAction
              icon="mic"
              title="Words & sentences"
              text="Record words and sentences in your dialect"
              onPress={fromQuick(train)}
              disabled={user?.onAuditHold}
            />
            {conversationsOn ? (
              <QuickAction
                icon="chatbubbles"
                title="Domain conversation"
                text="Answer an everyday scenario out loud"
                onPress={fromQuick(() => router.push('/conversation'))}
                disabled={user?.onAuditHold}
              />
            ) : null}
            {validationOn ? (
              <QuickAction
                icon="checkmark-done-circle"
                title="Dialect validation"
                text="Check other trainers and earn"
                onPress={fromQuick(() => router.push('/validate'))}
                disabled={user?.onAuditHold}
              />
            ) : null}
            <QuickAction
              icon="notifications"
              title="Notifications"
              text={unread ? `${unread} unread` : 'Updates, courses and news'}
              onPress={fromQuick(() => router.push('/notifications'))}
            />
          </View>
        </Pressable>
      )}
      <RingLauncher
        items={items}
        open={open}
        onOpenChange={(o) => {
          setQuick(false);
          setOpen(o);
        }}
        onLongPress={() => {
          setOpen(false);
          setQuick(true);
        }}
        bottom={bottom}
        label="Dialect Library menu"
        longPressLabel="Quick start: pick a training task or open notifications"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
  quick: { position: 'absolute', left: 20, right: 20, gap: 10 },
  quickTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 4,
  },
  qa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: radius.lg + 2,
    borderWidth: 1,
  },
  qaIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qaTitle: { fontSize: 16, fontWeight: '800' },
  qaText: { fontSize: 13, marginTop: 2, marginRight: space.sm },
});

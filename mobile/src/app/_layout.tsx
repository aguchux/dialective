import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { FeedbackProvider } from '@/components/feedback';
import { Body, Button, Centered, Title } from '@/components/ui';
import { useInstallTracking } from '@/features/install/install-tracking';
import { usePushNotifications } from '@/features/notifications/push';
import { useMicPermissionOnLaunch } from '@/features/permissions/mic-on-launch';
import { ApiError } from '@/lib/errors';
import { useWelcomeSeen } from '@/lib/prefs';
import { useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

// React Native has no window focus: tell React Query when the app comes back
// to the foreground, so every screen on show refetches stale data then.
AppState.addEventListener('change', (state) => {
  focusManager.setFocused(state === 'active');
});

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Don't hammer the api retrying a 4xx -- only transient failures.
        retry: (count, err) =>
          count < 2 && !(err instanceof ApiError && err.status >= 400 && err.status < 500),
      },
    },
  });
}

export default function RootLayout() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <FeedbackProvider>
            <StatusBar style="auto" />
            <RootNavigator />
          </FeedbackProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { status, user, retryBoot, signOut } = useAuth();
  const t = useTheme();
  const welcomeSeen = useWelcomeSeen();
  const welcomed = welcomeSeen === true;
  const signedIn = status === 'signedIn' && !!user;
  const onboarded = signedIn && user.onboardingComplete;

  usePushNotifications(onboarded);
  useMicPermissionOnLaunch(onboarded && welcomed);
  useInstallTracking(signedIn);

  const booting = status === 'loading' || welcomeSeen === null;
  useEffect(() => {
    if (!booting) void SplashScreen.hideAsync();
  }, [booting]);

  if (booting) {
    return (
      <Centered>
        <ActivityIndicator color={t.accent} size="large" />
      </Centered>
    );
  }

  if (status === 'unreachable' && welcomed) {
    return (
      <Centered>
        <Title sub="We couldn't reach Dialect Library. Check your connection and try again.">
          You’re offline
        </Title>
        <Button label="Try again" onPress={retryBoot} />
        <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
      </Centered>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: t.bg },
        // Pushed screens slide in from the right and swipe back from
        // anywhere on iOS; the back arrow and Android back do the same.
        animation: 'slide_from_right',
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
      }}
    >
      <Stack.Protected guard={!welcomed}>
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={welcomed && !signedIn}>
        <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={welcomed && signedIn && !onboarded}>
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={welcomed && onboarded}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="train" options={TASK_SCREEN} />
        <Stack.Screen name="conversation" options={TASK_SCREEN} />
        <Stack.Screen name="validate" options={TASK_SCREEN} />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="notification-settings" />
        <Stack.Screen name="dialect" />
        <Stack.Screen name="start-training" />
        <Stack.Screen name="scores" />
        <Stack.Screen name="tokens" />
        <Stack.Screen name="transactions" />
        <Stack.Screen name="earnings-history" />
        <Stack.Screen name="withdraw" />
        <Stack.Screen name="payout-accounts" />
        <Stack.Screen name="payout-account-add" />
        <Stack.Screen name="verify-identity" />
        <Stack.Screen name="licence" />
        <Stack.Screen name="licence-update" />
        <Stack.Screen name="licence-sign" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="phone" />
        <Stack.Screen name="security" />
        <Stack.Screen name="delete-account" />
      </Stack.Protected>
    </Stack>
  );
}

/**
 * Training tasks open full screen from the bottom. Swipe-to-dismiss is off so
 * a take can't be lost by accident; the close button and Android back ask
 * first (useLeaveGuard).
 */
const TASK_SCREEN = {
  presentation: 'fullScreenModal',
  animation: 'slide_from_bottom',
  gestureEnabled: false,
} as const;

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Centered>
      <Title sub={error.message}>Something went wrong</Title>
      <Body muted>Please try again. If this keeps happening, contact support.</Body>
      <Button label="Try again" onPress={retry} />
    </Centered>
  );
}

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Body, Button, Centered, Title } from '@/components/ui';
import { usePushNotifications } from '@/features/notifications/push';
import { ApiError } from '@/lib/errors';
import { useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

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
          <StatusBar style="auto" />
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { status, user, retryBoot, signOut } = useAuth();
  const t = useTheme();
  const signedIn = status === 'signedIn' && !!user;
  const onboarded = signedIn && user.onboardingComplete;

  usePushNotifications(onboarded);

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') {
    return (
      <Centered>
        <ActivityIndicator color={t.accent} size="large" />
      </Centered>
    );
  }

  if (status === 'unreachable') {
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
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="train"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen
          name="conversation"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen
          name="validate"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="notification-settings" />
        <Stack.Screen name="dialect" />
        <Stack.Screen name="scores" />
        <Stack.Screen name="tokens" />
        <Stack.Screen name="payout-accounts" />
        <Stack.Screen name="payout-account-add" />
        <Stack.Screen name="verify-identity" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="phone" />
        <Stack.Screen name="security" />
        <Stack.Screen name="delete-account" />
      </Stack.Protected>
    </Stack>
  );
}

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Centered>
      <Title sub={error.message}>Something went wrong</Title>
      <Body muted>Please try again. If this keeps happening, contact support.</Body>
      <Button label="Try again" onPress={retry} />
    </Centered>
  );
}

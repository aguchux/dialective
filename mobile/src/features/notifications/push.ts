import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { api } from '@/lib/api';

import { openNotificationTarget } from './open-target';

/**
 * Push notifications. api sends through Expo's push service to the Expo push
 * token registered here (PUT /notifications/push-devices); FCM and APNs
 * credentials live in the EAS project, never in the app or api.
 */

// Show notifications that arrive while the app is open, too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let registeredToken: string | null = null;

// Settles once the notification permission prompt (if any) has closed, so
// another OS prompt (the microphone on launch) never collides with it.
let settlePrompt: () => void = () => undefined;
const promptDone = new Promise<void>((resolve) => {
  settlePrompt = resolve;
});

/** Resolves when push registration no longer needs the screen for its prompt. */
export function whenPushPromptDone(): Promise<void> {
  return promptDone;
}

/** Asks for permission (once) and registers this device for the signed-in user. */
async function registerForPush(): Promise<void> {
  try {
    await registerDevice();
  } finally {
    settlePrompt();
  }
}

async function registerDevice(): Promise<void> {
  // Simulators/emulators can't receive remote push.
  if (!Device.isDevice) return;

  if (Platform.OS === 'android') {
    // Must exist before the permission prompt on Android 13+. HIGH makes
    // pushes pop up as heads-up banners while the trainer is in another app.
    // Android never raises an existing channel's importance, so a channel
    // created at DEFAULT by an older build is recreated once.
    const existing = await Notifications.getNotificationChannelAsync('default');
    if (existing && existing.importance < AndroidImportance.HIGH) {
      await Notifications.deleteNotificationChannelAsync('default');
    }
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Updates',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      showBadge: true,
    });
  }

  let { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && canAskAgain) {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  settlePrompt();
  if (status !== 'granted') return;

  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
    ?.eas?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

  await api.put('/notifications/push-devices', {
    token,
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    appVersion: Constants.expoConfig?.version,
  });
  registeredToken = token;
}

/**
 * This device's Expo push token, or null. Uses the one registered this run,
 * else asks Expo again when permission was granted, so sign-out can remove
 * it even when registration never finished this launch. Never throws.
 */
export async function devicePushToken(): Promise<string | null> {
  if (registeredToken) return registeredToken;
  try {
    if (!Device.isDevice) return null;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return null;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
      ?.eas?.projectId;
    const lookup = Notifications.getExpoPushTokenAsync({ projectId }).then((t) => t.data);
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000));
    return await Promise.race([lookup, timeout]);
  } catch {
    return null;
  }
}

/**
 * Stops pushes to this device for the current user. Call while the access
 * token is still valid, i.e. before /auth/logout. Best effort; sign-out also
 * sends the token with /auth/logout, which removes it server-side.
 */
export async function unregisterFromPush(token: string | null): Promise<void> {
  registeredToken = null;
  if (!token) return;
  await api.post('/notifications/push-devices/remove', { token }).catch(() => undefined);
}

/**
 * Registers for push whenever `enabled` becomes true (signed in and
 * onboarded), and opens a tapped notification's link.
 */
export function usePushNotifications(enabled: boolean) {
  const queryClient = useQueryClient();

  // A push means a new inbox item: refresh the bell badge and the inbox now
  // instead of waiting for the 60-second poll.
  useEffect(() => {
    if (!enabled) return;
    const sub = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => sub.remove();
  }, [enabled, queryClient]);

  useEffect(() => {
    if (!enabled) return;
    registerForPush().catch((err: unknown) => {
      // Expo Go and devices without Play Services can't get a token; the app
      // works without push, so this is not surfaced to the user.
      console.warn('Push registration failed', err);
    });
  }, [enabled]);

  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    // The hook replays the last tap after a relaunch until it's cleared.
    void Notifications.clearLastNotificationResponseAsync();
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    openNotificationTarget(lastResponse.notification.request.content.data?.href);
  }, [enabled, lastResponse, queryClient]);
}

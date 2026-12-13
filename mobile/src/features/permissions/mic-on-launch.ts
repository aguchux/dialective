import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { useEffect } from 'react';
import { Linking } from 'react-native';

import { useFeedback } from '../../components/feedback';
import { whenPushPromptDone } from '../notifications/push';

// Once per app process: a sheet that reappears on every focus would nag.
let checkedThisLaunch = false;

/** Waits for the push prompt, but never longer than this. */
const PUSH_PROMPT_WAIT_MS = 15_000;

/**
 * Recording is the core of the app, so the microphone is asked for on
 * launch (signed in and onboarded), not only at the first record press.
 * Runs after the notification prompt so two OS prompts never overlap. When
 * the OS will no longer show its prompt, a pull-up sheet offers Settings.
 */
export function useMicPermissionOnLaunch(enabled: boolean) {
  const feedback = useFeedback();

  useEffect(() => {
    if (!enabled || checkedThisLaunch) return;
    checkedThisLaunch = true;
    let alive = true;
    void (async () => {
      await Promise.race([
        whenPushPromptDone(),
        new Promise((resolve) => setTimeout(resolve, PUSH_PROMPT_WAIT_MS)),
      ]);
      const p = await getRecordingPermissionsAsync();
      if (p.granted) return;
      if (p.canAskAgain) {
        await requestRecordingPermissionsAsync();
        return;
      }
      if (!alive) return;
      const open = await feedback.confirm({
        title: 'Turn on the microphone',
        message:
          'Dialect Library records your voice during training, and microphone access is off. Open Settings, tap Permissions, then allow Microphone.',
        icon: 'mic',
        confirmLabel: 'Open Settings',
        cancelLabel: 'Not now',
      });
      if (open) void Linking.openSettings();
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
    // `feedback` is rebuilt on each provider render; the check runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}

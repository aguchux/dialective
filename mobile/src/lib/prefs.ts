import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * Device-local "has seen the welcome slides" flag. SecureStore is already a
 * dependency (tokens) and the value is tiny, so no other storage library is
 * needed. Exposed as a small external store so the root navigator re-renders
 * the moment the welcome is finished.
 */
const WELCOME_KEY = 'dl.welcomeSeen.v1';

let welcomeSeen: boolean | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function load() {
  if (welcomeSeen !== null) return;
  try {
    welcomeSeen = (await SecureStore.getItemAsync(WELCOME_KEY)) === '1';
  } catch {
    welcomeSeen = false;
  }
  emit();
}

/** null while loading, then whether the welcome slides were already shown. */
export function useWelcomeSeen(): boolean | null {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => welcomeSeen,
    () => welcomeSeen,
  );
}

export async function markWelcomeSeen(): Promise<void> {
  await SecureStore.setItemAsync(WELCOME_KEY, '1').catch(() => undefined);
  welcomeSeen = true;
  emit();
}

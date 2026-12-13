import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { api } from '../../lib/api';

const INSTALL_ID_KEY = 'dl.installationId';
/** Report again on returning to the app after this long, so "last seen" stays current. */
const REPORT_EVERY_MS = 6 * 60 * 60 * 1000;

/** RFC 4122 v4 layout. An install label, not a secret, so Math.random is enough. */
function uuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** One random id per installation, kept on the device (gone on uninstall). */
async function installationId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(INSTALL_ID_KEY);
  if (existing) return existing;
  const id = uuidV4();
  await SecureStore.setItemAsync(INSTALL_ID_KEY, id);
  return id;
}

async function report(): Promise<void> {
  const expo = Constants.expoConfig;
  const build = Platform.OS === 'ios' ? expo?.ios?.buildNumber : expo?.android?.versionCode;
  await api.put('/app-installations', {
    installationId: await installationId(),
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    appVersion: expo?.version?.slice(0, 32),
    buildVersion: build !== undefined ? String(build).slice(0, 32) : undefined,
    osVersion: Device.osVersion?.slice(0, 32) ?? undefined,
    deviceModel: Device.modelName?.slice(0, 80) ?? undefined,
  });
}

/**
 * Tells api this installation is in use by the signed-in trainer (admin ->
 * People -> App installs): on sign-in or launch, then again on returning to
 * the app every few hours. Best effort; failures are ignored.
 */
export function useInstallTracking(signedIn: boolean) {
  const lastReport = useRef(0);
  useEffect(() => {
    if (!signedIn) {
      lastReport.current = 0;
      return;
    }
    const send = () => {
      if (Date.now() - lastReport.current < REPORT_EVERY_MS) return;
      lastReport.current = Date.now();
      report().catch(() => {
        lastReport.current = 0;
      });
    };
    send();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') send();
    });
    return () => sub.remove();
  }, [signedIn]);
}

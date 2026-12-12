import * as SecureStore from 'expo-secure-store';

/**
 * The refresh token is the long-lived credential (30 days, rotate-on-use),
 * so it lives in the OS keychain/keystore via SecureStore -- never in
 * AsyncStorage. The access token (15 min) is persisted alongside it only so
 * a cold start can skip a refresh round-trip when it is still valid.
 */
const ACCESS_KEY = 'dl.accessToken';
const REFRESH_KEY = 'dl.refreshToken';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export async function loadTokens(): Promise<StoredTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_KEY),
    SecureStore.getItemAsync(REFRESH_KEY),
  ]);
  if (!refreshToken) return null;
  return { accessToken: accessToken ?? '', refreshToken };
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken),
    SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ]);
}

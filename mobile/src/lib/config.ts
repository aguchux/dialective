import Constants from 'expo-constants';

type Extra = { apiBaseUrl?: string; webBaseUrl?: string };

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

// EXPO_PUBLIC_* is inlined at bundle time, so a local `.env.local` can point
// a dev build at a local api (e.g. http://192.168.x.x:3000) without editing
// app.json. Falls back to production.
// A release build only ever talks https: a stray plain-http override (say a
// dev .env picked up by a store build) falls back to production instead of
// sending tokens in the clear.
function origin(value: string | undefined, production: string): string {
  const chosen = (value ?? production).replace(/\/+$/, '');
  return __DEV__ || /^https:\/\//i.test(chosen) ? chosen : production;
}

const apiOrigin = origin(
  process.env.EXPO_PUBLIC_API_BASE_URL ?? extra.apiBaseUrl,
  'https://api.dialectlibrary.com',
);

/** Every api route except /health lives under the global api/v1 prefix. */
export const API_BASE_URL = `${apiOrigin}/api/v1`;

export const WEB_BASE_URL = origin(
  process.env.EXPO_PUBLIC_WEB_BASE_URL ?? extra.webBaseUrl,
  'https://www.dialectlibrary.com',
);

export function webUrl(path: string): string {
  return `${WEB_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

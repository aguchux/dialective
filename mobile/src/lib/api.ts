import { API_BASE_URL } from './config';
import { ApiError } from './errors';
import { clearTokens, saveTokens, type StoredTokens } from './token-store';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  /** Public routes (login/register/geo) skip the bearer header and refresh. */
  auth?: boolean;
}

let tokens: StoredTokens | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setSessionTokens(next: StoredTokens | null) {
  tokens = next;
}

export function hasSession() {
  return tokens !== null;
}

export function getRefreshToken() {
  return tokens?.refreshToken ?? null;
}

/** AuthProvider registers this so a dead refresh token signs the user out. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return params.length ? `${url}?${params.join('&')}` : url;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

async function send(path: string, options: RequestOptions, withAuth: boolean) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (withAuth && tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;
  return fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

/**
 * Single-flight refresh. api rotates refresh tokens on every use and treats
 * a second presentation of an already-rotated token as replay, revoking the
 * WHOLE family -- so two screens that 401 at the same moment must share one
 * refresh call, never each fire their own with the same token.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const presented = tokens?.refreshToken;
  if (!presented) return Promise.resolve(false);

  refreshInFlight = (async () => {
    try {
      const response = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: presented }),
      });
      if (response.status === 401 || response.status === 403) {
        await expireSession();
        return false;
      }
      if (!response.ok) return false; // transient (5xx/maintenance): keep the session
      const next = (await response.json()) as StoredTokens;
      tokens = { accessToken: next.accessToken, refreshToken: next.refreshToken };
      await saveTokens(tokens);
      return true;
    } catch {
      return false; // offline: keep the session, the caller surfaces the error
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

async function expireSession() {
  tokens = null;
  await clearTokens();
  onSessionExpired?.();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const withAuth = options.auth !== false;
  let response = await send(path, options, withAuth);

  if (response.status === 401 && withAuth && tokens) {
    const refreshed = await refreshSession();
    if (refreshed) response = await send(path, options, withAuth);
  }

  const data = await parseBody(response);
  if (!response.ok) {
    const body = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
    throw new ApiError(response.status, body, `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query'], auth = true) =>
    apiRequest<T>(path, { query, auth }),
  post: <T>(path: string, body?: unknown, auth = true) =>
    apiRequest<T>(path, { method: 'POST', body: body ?? {}, auth }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  delete: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'DELETE', body }),
};

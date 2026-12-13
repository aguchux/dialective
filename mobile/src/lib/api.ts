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
let refreshInFlight: Promise<RefreshOutcome> | null = null;
let onSessionExpired: (() => void) | null = null;
// Bumped whenever the session is replaced (sign-in, sign-out). A refresh that
// started under an older session must not write its tokens back.
let sessionEpoch = 0;

type RefreshOutcome = 'refreshed' | 'expired' | 'transient';

export function setSessionTokens(next: StoredTokens | null) {
  sessionEpoch += 1;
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
function refreshSession(): Promise<RefreshOutcome> {
  if (refreshInFlight) return refreshInFlight;
  const presented = tokens?.refreshToken;
  if (!presented) return Promise.resolve('expired');
  const epoch = sessionEpoch;

  refreshInFlight = (async (): Promise<RefreshOutcome> => {
    try {
      const response = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: presented }),
      });
      // Signed out or signed in as someone else meanwhile: drop the result.
      if (epoch !== sessionEpoch) return 'expired';
      if (response.status === 401 || response.status === 403) {
        await expireSession();
        return 'expired';
      }
      if (!response.ok) return 'transient'; // 5xx/maintenance: keep the session
      const next = (await response.json()) as StoredTokens;
      if (epoch !== sessionEpoch) return 'expired';
      tokens = { accessToken: next.accessToken, refreshToken: next.refreshToken };
      await saveTokens(tokens);
      return 'refreshed';
    } catch {
      return 'transient'; // offline: keep the session, the caller surfaces the error
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/** Thrown when the session could not be renewed for a temporary reason (offline, api down). */
export class SessionUnavailableError extends Error {
  constructor() {
    super('Network error. Check your connection and try again.');
    this.name = 'SessionUnavailableError';
  }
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
    const outcome = await refreshSession();
    if (outcome === 'refreshed') response = await send(path, options, withAuth);
    // Not the user's fault, and the stored session may still be good: report
    // it as unavailable rather than as the 401, which would sign them out.
    else if (outcome === 'transient') throw new SessionUnavailableError();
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

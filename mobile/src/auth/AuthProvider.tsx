import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { devicePushToken, unregisterFromPush } from '../features/notifications/push';
import { api, getRefreshToken, setSessionExpiredHandler, setSessionTokens } from '../lib/api';
import { ApiError } from '../lib/errors';
import { clearTokens, loadTokens, saveTokens } from '../lib/token-store';
import { isPendingOtp, type AuthResult, type PendingOtp, type PublicUser } from '../lib/types';

/**
 * api owns identity end to end (AGENTS.md "Authentication"): this provider
 * only stores the token pair api issues and calls /auth/* -- it never mints
 * or verifies a token itself.
 */
type Status = 'loading' | 'signedOut' | 'signedIn' | 'unreachable';

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  referralCode?: string;
}

interface AuthContextValue {
  status: Status;
  user: PublicUser | null;
  /** Resolves to a PendingOtp when the account has 2FA on; otherwise signs in. */
  signIn: (email: string, password: string) => Promise<PendingOtp | null>;
  register: (input: RegisterInput) => Promise<PendingOtp>;
  verifyOtp: (ticket: string, code: string) => Promise<void>;
  resendOtp: (ticket: string) => Promise<void>;
  refreshUser: () => Promise<PublicUser | null>;
  /** Apply a PublicUser an api call already returned (profile edits), skipping a refetch. */
  applyUser: (next: PublicUser) => void;
  /** Clear the local session without calling api (after the account is closed). */
  endLocalSession: () => Promise<void>;
  signOut: () => Promise<void>;
  retryBoot: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [bootAttempt, setBootAttempt] = useState(0);

  const resetToSignedOut = useCallback(() => {
    setSessionTokens(null);
    setUser(null);
    setStatus('signedOut');
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setSessionExpiredHandler(resetToSignedOut);
    return () => setSessionExpiredHandler(null);
  }, [resetToSignedOut]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus('loading');
      const stored = await loadTokens();
      if (!stored) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      setSessionTokens(stored);
      try {
        // An expired access token 401s here and apiRequest transparently
        // refreshes once before retrying.
        const me = await api.get<PublicUser>('/auth/me');
        if (cancelled) return;
        setUser(me);
        setStatus('signedIn');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await clearTokens();
          resetToSignedOut();
        } else {
          // Offline or api down: keep the stored tokens and offer a retry
          // rather than throwing away a valid 30-day session.
          setStatus('unreachable');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bootAttempt, resetToSignedOut]);

  const completeAuth = useCallback(
    async (result: AuthResult) => {
      const tokens = { accessToken: result.accessToken, refreshToken: result.refreshToken };
      setSessionTokens(tokens);
      await saveTokens(tokens);
      queryClient.clear();
      setUser(result.user);
      setStatus('signedIn');
    },
    [queryClient],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await api.post<AuthResult | PendingOtp>(
        '/auth/login',
        { email, password },
        false,
      );
      if (isPendingOtp(result)) return result;
      await completeAuth(result);
      return null;
    },
    [completeAuth],
  );

  const register = useCallback(
    (input: RegisterInput) =>
      api.post<PendingOtp>(
        '/auth/register',
        {
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          password: input.password,
          ...(input.referralCode ? { referralCode: input.referralCode } : {}),
        },
        false,
      ),
    [],
  );

  const verifyOtp = useCallback(
    async (ticket: string, code: string) => {
      const result = await api.post<AuthResult>('/auth/otp/verify', { ticket, code }, false);
      await completeAuth(result);
    },
    [completeAuth],
  );

  const resendOtp = useCallback(async (ticket: string) => {
    await api.post<void>('/auth/otp/resend', { ticket }, false);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.get<PublicUser>('/auth/me');
      setUser(me);
      return me;
    } catch {
      return null;
    }
  }, []);

  const signOut = useCallback(async () => {
    const pushToken = await devicePushToken();
    // Needs the access token, so it goes before /auth/logout.
    await unregisterFromPush(pushToken);
    const refreshToken = getRefreshToken();
    // Revokes the whole refresh-token family server-side, and removes this
    // device's push token even if the call above could not. Best effort: the
    // local session is cleared regardless so the user is never stuck.
    if (refreshToken) {
      await api
        .post<void>('/auth/logout', { refreshToken, ...(pushToken ? { pushToken } : {}) }, false)
        .catch(() => undefined);
    }
    await clearTokens();
    resetToSignedOut();
  }, [resetToSignedOut]);

  const applyUser = useCallback((next: PublicUser) => setUser(next), []);

  const endLocalSession = useCallback(async () => {
    // The server already removed every push token of a closed account; this
    // just forgets the local copy.
    await unregisterFromPush(await devicePushToken());
    await clearTokens();
    resetToSignedOut();
  }, [resetToSignedOut]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signIn,
      register,
      verifyOtp,
      resendOtp,
      refreshUser,
      applyUser,
      endLocalSession,
      signOut,
      retryBoot: () => setBootAttempt((n) => n + 1),
    }),
    [
      status,
      user,
      signIn,
      register,
      verifyOtp,
      resendOtp,
      refreshUser,
      applyUser,
      endLocalSession,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

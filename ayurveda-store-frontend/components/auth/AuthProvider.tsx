'use client';

/**
 * Session state.
 *
 * The access token is held in memory only — never localStorage, because
 * anything readable by script is readable by injected script. The durable half
 * of the session is the httpOnly refresh cookie, which JavaScript cannot touch.
 *
 * On mount the provider calls `/auth/refresh`: if the cookie is present and
 * valid it returns a fresh access token and the user, which is how a signed-in
 * visitor survives a page reload without the token ever being persisted. A
 * failure here is the normal "not signed in" path, not an error.
 *
 * The token is also refreshed on a timer, slightly before its 15-minute
 * lifetime, so a long-lived tab does not start failing requests.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { apiFetch } from '@/lib/api';
import type { User } from '@/lib/types';

/** Refresh at 13 minutes against a 15-minute token, leaving slack for latency. */
const REFRESH_INTERVAL_MS = 13 * 60 * 1000;

interface AuthResponse {
  user: User;
  accessToken: string;
}

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  /** True until the initial refresh settles, so UI can avoid flashing "Sign in". */
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName?: string;
  phone?: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const applySession = useCallback((session: AuthResponse) => {
    if (!mounted.current) return;
    setUser(session.user);
    setAccessToken(session.accessToken);
  }, []);

  /** Exchange the refresh cookie for a new access token. */
  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const session = await apiFetch<AuthResponse>('/auth/refresh', {
        method: 'POST',
        cache: 'no-store',
      });
      applySession(session);
      return true;
    } catch {
      // No cookie, or it expired — the visitor is simply signed out.
      if (mounted.current) {
        setUser(null);
        setAccessToken(null);
      }
      return false;
    }
  }, [applySession]);

  useEffect(() => {
    void refreshSession().finally(() => {
      if (mounted.current) setIsLoading(false);
    });
  }, [refreshSession]);

  // Keep the in-memory token alive while the tab is open.
  useEffect(() => {
    if (!accessToken) return;
    const timer = setInterval(() => { void refreshSession(); }, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [accessToken, refreshSession]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    accessToken,
    isLoading,

    login: async (email, password) => {
      const session = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
        cache: 'no-store',
      });
      applySession(session);
      return session.user;
    },

    register: async (input) => {
      const session = await apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: input,
        cache: 'no-store',
      });
      applySession(session);
      return session.user;
    },

    logout: async () => {
      try {
        await apiFetch('/auth/logout', { method: 'POST', cache: 'no-store' });
      } finally {
        // Clear locally even if the request failed; the token is in memory and
        // the visitor expects to be signed out either way.
        if (mounted.current) {
          setUser(null);
          setAccessToken(null);
        }
      }
    },

    refreshUser: async () => {
      if (!accessToken) return;
      try {
        const data = await apiFetch<{ user: User }>('/auth/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        });
        if (mounted.current) setUser(data.user);
      } catch {
        await refreshSession();
      }
    },
  }), [user, accessToken, isLoading, applySession, refreshSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

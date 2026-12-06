'use client';

import {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
} from 'react';
import {
  ApiError, authApi, clearAccessToken, getAccessToken, onSessionRefresh,
  refreshSession, type AuthUser, type LoginInput, type RegisterInput,
} from '@/lib/store-api';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const tokens = await refreshSession();
      if (!active) return;
      if (!tokens) {
        setUser(null);
        setStatus('unauthenticated');
        return;
      }
      try {
        const profile = await authApi.me();
        if (!active) return;
        setUser(profile);
        setStatus('authenticated');
      } catch {
        if (!active) return;
        clearAccessToken();
        setUser(null);
        setStatus('unauthenticated');
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => onSessionRefresh((tokens) => {
    if (!tokens) {
      setUser(null);
      setStatus('unauthenticated');
    }
  }), []);

  const login = useCallback(async (input: LoginInput) => {
    const result = await authApi.login(input);
    setUser(result.user);
    setStatus('authenticated');
    return result.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await authApi.register(input);
    setUser(result.user);
    setStatus('authenticated');
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); }
    finally {
      setUser(null);
      setStatus('unauthenticated');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setStatus('unauthenticated');
      return;
    }
    try {
      const profile = await authApi.me();
      setUser(profile);
      setStatus('authenticated');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearAccessToken();
        setUser(null);
        setStatus('unauthenticated');
        return;
      }
      throw error;
    }
  }, []);

  const value = useMemo(() => ({
    status, user, isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading', login, register, logout, refreshUser,
  }), [status, user, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

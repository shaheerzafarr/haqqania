'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  apiRequest,
  getCurrencySymbol,
  setCurrencySymbol,
  setStoredToken,
} from '@/lib/api';

export type UserRole = 'super-admin' | 'admin' | 'teacher';

export interface AuthUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  status: string;
  role: {
    _id: string;
    name: UserRole;
  };
  /** First sign-in is not finished: only the face scan is available. */
  faceEnrollmentRequired?: boolean;
  /** Teachers: false when the face is not used and location alone is enough. */
  biometricRequired?: boolean;
}

/** Where a user belongs right after signing in. */
export function homePath(user: AuthUser): string {
  if (user.faceEnrollmentRequired) return '/teacher/biometric';
  return user.role?.name === 'teacher' ? '/teacher/attendance' : '/dashboard';
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  // Changes only when the stored symbol turns out to be out of date.
  const [displayKey, setDisplayKey] = useState(0);

  const loadDisplaySettings = useCallback(async (me: AuthUser) => {
    if (me.faceEnrollmentRequired) return; // not available to them yet
    const settings = await apiRequest('/school-settings').catch(() => null);
    const before = getCurrencySymbol();
    setCurrencySymbol(settings?.feeRules?.currencySymbol);
    if (getCurrencySymbol() !== before) setDisplayKey((k) => k + 1);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiRequest<AuthUser>('/users/me');
      setUser(me);
      loadDisplaySettings(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [loadDisplaySettings]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser; token: string }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    );
    if (res.token) {
      setStoredToken(res.token);
    }
    setUser(res.user);
    loadDisplaySettings(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, login, logout }}
    >
      <React.Fragment key={displayKey}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { setUnauthorizedHandler } from './http';
import { readAuth, tokenExpiry, writeAuth, type StoredAuth } from './tokenStore';

interface AuthCtx {
  auth: StoredAuth | null;
  login(email: string, password: string): Promise<void>;
  logout(): void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => readAuth());

  const logout = useCallback(() => {
    writeAuth(null);
    setAuth(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const token = await api.login(email.trim(), password);
    const next = { token, email: email.trim() };
    writeAuth(next);
    setAuth(next);
  }, []);

  // Sign out automatically when the JWT's own expiry time is reached.
  useEffect(() => {
    if (!auth) return;
    const exp = tokenExpiry(auth.token);
    if (!exp) return;
    const id = setTimeout(logout, Math.max(0, Math.min(exp - Date.now(), 2_147_000_000)));
    return () => clearTimeout(id);
  }, [auth, logout]);

  // Expired/invalid token anywhere -> back to login.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(() => ({ auth, login, logout }), [auth, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}

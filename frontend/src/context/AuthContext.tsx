import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setUnauthorizedHandler, tokenStore, toApiError } from "../services/apiClient";
import { authService } from "../services/authService";
import { userService } from "../services/userService";
import type { Role, UserProfile } from "../types/api";
import { isExpired, readClaims, type SessionClaims } from "../utils/jwt";

interface AuthValue {
  status: "loading" | "authenticated" | "anonymous";
  claims: SessionClaims | null;
  profile: UserProfile | null;
  role: Role | null;
  isAnalyst: boolean;
  sessionMessage: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: (message?: string) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [claims, setClaims] = useState<SessionClaims | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<AuthValue["status"]>("loading");
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const logout = useCallback((message?: string) => {
    tokenStore.clear();
    setClaims(null);
    setProfile(null);
    setStatus("anonymous");
    setSessionMessage(message ?? null);
  }, []);

  const loadProfile = useCallback(async (c: SessionClaims) => {
    const p = await userService.profile(c.sub);
    setProfile(p);
  }, []);

  const activate = useCallback(async (token: string) => {
    const c = readClaims(token);
    if (!c || isExpired(c)) { logout("Your session has expired. Sign in again."); return; }
    tokenStore.set(token);
    setClaims(c);
    try { await loadProfile(c); } catch { /* profile is optional for rendering; pages handle errors */ }
    setStatus("authenticated");
    setSessionMessage(null);
  }, [loadProfile, logout]);

  // Restore an existing session on load.
  useEffect(() => {
    const t = tokenStore.get();
    if (t) void activate(t); else setStatus("anonymous");
  }, [activate]);

  // Any 401 from the API ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => logout("Your session has expired. Sign in again."));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Expire proactively at the token's exp.
  useEffect(() => {
    if (!claims) return;
    const ms = claims.exp * 1000 - Date.now();
    const t = setTimeout(() => logout("Your session has expired. Sign in again."), Math.max(0, Math.min(ms, 2 ** 31 - 1)));
    return () => clearTimeout(t);
  }, [claims, logout]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const { access_token } = await authService.login(email, password);
      await activate(access_token);
    } catch (e) {
      throw toApiError(e);
    }
  }, [activate]);

  const refreshProfile = useCallback(async () => { if (claims) await loadProfile(claims); }, [claims, loadProfile]);

  const value = useMemo<AuthValue>(() => ({
    status, claims, profile, sessionMessage,
    role: claims?.role ?? null,
    isAnalyst: claims?.role === "analyst" || claims?.role === "admin",
    login, logout, refreshProfile,
  }), [status, claims, profile, sessionMessage, login, logout, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

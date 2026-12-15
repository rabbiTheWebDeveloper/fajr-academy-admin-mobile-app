import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { ApiError, apiRaw, readAuthCookie, setSessionEndedHandler } from "@/api/client";
import { Session, type SessionUser } from "@/api/session";

type Status = "loading" | "signedOut" | "signedIn";

interface AuthValue {
  status: Status;
  user: SessionUser | null;
  /** Shown once on the login screen after the server ended the session */
  endedNotice: string;
  clearEndedNotice: () => void;
  /** Resolves when signed in; throws an Error whose message is fit to show */
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Merge fresh profile fields (name, avatar) into the signed-in user */
  updateUser: (patch: Partial<SessionUser>) => void;
  /** Ask the server for the account again (role and permissions may have changed) */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** These roles have their own portals; everyone else (admins and custom dashboard roles) belongs in this app */
const OTHER_PORTAL_ROLES = ["student", "teacher", "staff"];

const WRONG_PORTAL =
  "This app is for the admin dashboard. Students and teachers use the Fajr Academy app, and staff accounts sign in on the website: app.fajracademy.io";

/** The website re-checks the session every 5 minutes; so does the app while it is open */
const RECHECK_MS = 5 * 60 * 1000;

export function isDashboardRole(role: unknown): boolean {
  return typeof role === "string" && role.length > 0 && !OTHER_PORTAL_ROLES.includes(role);
}

interface LoginReply {
  success?: boolean;
  message?: string;
  user?: Record<string, unknown> & { _id?: unknown; role?: string; fullName?: string; permissions?: unknown };
}

function toSessionUser(raw: NonNullable<LoginReply["user"]>): SessionUser {
  const permissions = Array.isArray(raw.permissions) ? raw.permissions.filter((p): p is string => typeof p === "string") : [];
  return { ...raw, _id: String(raw._id ?? ""), role: String(raw.role ?? ""), fullName: String(raw.fullName ?? ""), permissions };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [endedNotice, setEndedNotice] = useState("");
  const signedIn = useRef(false);

  const dropSession = useCallback(async (notice: string) => {
    if (!signedIn.current) return;
    signedIn.current = false;
    await Session.clear();
    setUser(null);
    setEndedNotice(notice);
    setStatus("signedOut");
  }, []);

  /** Reads the account again. A 401 goes through the session-ended handler; offline keeps what is stored. */
  const refreshUser = useCallback(async () => {
    if (!signedIn.current) return;
    try {
      const reply = await apiRaw<LoginReply>("/api/auth/me");
      if (!reply.ok || !reply.data?.user || !signedIn.current) return;
      const fresh = toSessionUser(reply.data.user);
      if (!isDashboardRole(fresh.role)) {
        // The account was moved to another portal's role
        await dropSession(WRONG_PORTAL);
        return;
      }
      setUser(fresh);
      void Session.saveUser(fresh);
    } catch {
      // Offline: keep the stored session; screens show their own "no connection" state
    }
  }, [dropSession]);

  // Start-up: a stored session opens the app straight away; the server confirms it in the background
  useEffect(() => {
    let alive = true;
    (async () => {
      const stored = await Session.load().catch(() => ({ mode: null, user: null }));
      if (!alive) return;
      if (!stored.mode || !stored.user || !isDashboardRole(stored.user.role)) {
        await Session.clear();
        setStatus("signedOut");
        return;
      }
      signedIn.current = true;
      setUser(stored.user);
      setStatus("signedIn");
      void refreshUser();
    })();
    return () => {
      alive = false;
    };
  }, [refreshUser]);

  // Permissions are decided on the server and can change at any time: re-check on a timer and on return to the app
  useEffect(() => {
    if (status !== "signedIn") return undefined;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refreshUser();
    }, RECHECK_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshUser();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [status, refreshUser]);

  useEffect(() => {
    setSessionEndedHandler(() => {
      void dropSession("Your session has ended. Please sign in again.");
    });
    return () => setSessionEndedHandler(null);
  }, [dropSession]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const credentials = { email: identifier.trim(), password };
    let reply;
    try {
      reply = await apiRaw<LoginReply>("/api/auth/login", { method: "POST", body: credentials, keepSessionOn401: true });
    } catch (error) {
      throw new Error(error instanceof ApiError ? error.message : "Network error. Please check your connection and try again.");
    }
    if (!reply.ok || !reply.data?.success || !reply.data.user) {
      throw new Error(reply.data?.message || "Login failed. Please try again.");
    }

    if (!isDashboardRole(reply.data.user.role)) {
      // Nothing was stored on the phone; just leave the server session to lapse
      throw new Error(WRONG_PORTAL);
    }
    const nextUser = toSessionUser(reply.data.user);

    const token = Platform.OS === "web" ? null : readAuthCookie(reply.headers);
    if (token) {
      await Session.startWithToken(token, nextUser);
    } else if (Platform.OS === "web") {
      await Session.startWithJar(nextUser);
    } else {
      // This phone did not expose the login cookie: sign in again through the system cookie store instead
      const viaJar = await apiRaw<LoginReply>("/api/auth/login", { method: "POST", body: credentials, keepSessionOn401: true, useCookieJar: true });
      if (!viaJar.ok || !viaJar.data?.success) throw new Error(viaJar.data?.message || "Login failed. Please try again.");
      await Session.startWithJar(nextUser);
      const check = await apiRaw("/api/auth/me", { keepSessionOn401: true });
      if (!check.ok) {
        await Session.clear();
        throw new Error("Signed in, but this phone could not keep the session. Please update the app or contact support.");
      }
    }

    await Session.rememberIdentifier(credentials.email).catch(() => {});
    signedIn.current = true;
    setEndedNotice("");
    setUser(nextUser);
    setStatus("signedIn");
    // The website records each dashboard visit; so does the app (best effort)
    void apiRaw("/api/track-visit", { method: "POST", body: {}, keepSessionOn401: true }).catch(() => {});
  }, []);

  const signOut = useCallback(async () => {
    if (!signedIn.current) return;
    try {
      await apiRaw("/api/auth/logout", { method: "POST", body: {}, keepSessionOn401: true, timeoutMs: 8000 });
    } catch {
      // Offline: the token is removed from the phone below, which is what matters
    }
    signedIn.current = false;
    await Session.clear();
    setUser(null);
    setStatus("signedOut");
  }, []);

  const updateUser = useCallback((patch: Partial<SessionUser>) => {
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, ...patch } as SessionUser;
      void Session.saveUser(next);
      return next;
    });
  }, []);

  const clearEndedNotice = useCallback(() => setEndedNotice(""), []);

  const value = useMemo<AuthValue>(
    () => ({ status, user, endedNotice, clearEndedNotice, signIn, signOut, updateUser, refreshUser }),
    [status, user, endedNotice, clearEndedNotice, signIn, signOut, updateUser, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

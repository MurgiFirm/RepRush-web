'use client';
/**
 * Who the app thinks you are.
 *
 * `user` is whose data this page is showing, not whether the login works. When a
 * login runs out it stays, so a running workout and the last answers stay on
 * screen; only a public page (where you log in) sees nobody. The token and the
 * account rules live in `account.ts`.
 */
import { createContext, useContext, useState, useEffect, useReducer, useRef, ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authApi } from './api';
import { askForLogin, isPublicRoute } from './api/client';
import {
  account, canSend, expireToken, getToken, leaveAccount, NEEDS_LOGIN, readMine, setToken, writeMine,
} from './account';
import { clerkSignOut } from './clerk-signout';
import { flushOutbox } from './offline';
import { disablePush } from './push';

const USER_CACHE_KEY = 'reprush_user_v1';
/** How long log out waits for the server. Offline it must not hang. */
const LOGOUT_WAIT_MS = 3_000;

/** Last known profile, so the app can boot offline instead of bouncing to /login. */
const getCachedUser = () => readMine<User | null>(USER_CACHE_KEY, null);

interface User {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'user';
  heightCm?: number;
  weightKg?: number;
  profileImage?: string;
  isActivated: boolean;
  /** ISO instant the account was made. `homeApi.starter` counts the first week from it. */
  createdAt?: string;
  // Written by the onboarding funnel (P4). `/auth/me` has always returned the
  // whole entity; these were just missing from the type. `sex` and `birthDate`
  // pick the strength-standards column, so the Calculator needs them.
  username?: string;
  bio?: string;
  sex?: 'male' | 'female';
  birthDate?: string;
  avatarId?: string;
  experience?: string;
  goal?: string;
  trainingLocation?: string;
}

/** What every way of logging in answers. */
interface Session {
  token?: string;
  user: User;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** `to` is where they go once in. Pass it here: a router call of your own can lose to the fresh page. */
  login: (email: string, password: string, to?: (user: User) => string) => Promise<User>;
  /** Every other way in, with what the server answered. Same rule for `to`. */
  enter: (data: Session, to?: string) => void;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * A `?next=` is written by whoever made the link, so only a page of this app is followed:
 * `javascript:` would run as us, and another site could pose as us. Null for anything else.
 */
export function ownPath(next: string | null): string | null {
  if (!next) return null;
  try {
    return new URL(next, window.location.origin).origin === window.location.origin ? next : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const pathname = usePathname();
  const router = useRouter();
  /** The first person this page showed. Screens keep answers in memory, so another one needs a fresh page. */
  const seen = useRef<number | null>(null);

  const accept = (person: User, to?: string) => {
    writeMine(USER_CACHE_KEY, person);
    window.dispatchEvent(new Event('reprush:prefs'));
    if (seen.current !== null && seen.current !== person.id) {
      // Load where the caller was going. A reload of this page would beat their navigation and lose it.
      if (to) window.location.replace(to);
      else window.location.reload();
      return;
    }
    seen.current = person.id;
    setUser(person);
    // Signing in is when a waiting workout should go.
    void flushOutbox();
    if (to) router.replace(to);
  };

  const enter = ({ token, user: person }: Session, to?: string) => {
    // A gym's login page answers 200 too. It must not become the saved profile.
    if (typeof person?.id !== 'number') throw new Error('that answer was not from our server');
    if (token) setToken(token);
    accept(person, to);
  };

  /** Keep who is here, or take the cached profile. */
  const keep = () => {
    const cached = getCachedUser();
    if (cached) seen.current ??= cached.id;
    setUser((now) => now ?? cached);
  };

  const loginEnded = () => {
    keep();
    if (account() !== null) askForLogin();
  };

  const refresh = async () => {
    const token = getToken();
    try {
      const res = await authApi.me();
      // The server also takes a cookie. With no token nothing may be sent, so that is not a login.
      if (!canSend()) return loginEnded();
      // A 200 that is not a person (a gym's login page) says nothing about who is here.
      if (typeof res.data?.id !== 'number') return keep();
      if (String(res.data.id) !== account()) return; // the answer to an older login
      accept(res.data);
    } catch (err: any) {
      // Only a 401 ends a login. No signal, a 403 or a 500 keep the person.
      if (err?.response?.status !== 401) return keep();
      const now = getToken();
      if (now && now !== token) return; // somebody logged in since we asked
      if (now) expireToken();
      loginEnded();
    }
  };

  useEffect(() => {
    window.addEventListener(NEEDS_LOGIN, redraw);
    refresh().finally(() => setLoading(false));
    return () => window.removeEventListener(NEEDS_LOGIN, redraw);
  }, []);

  const login = async (email: string, password: string, to?: (user: User) => string) => {
    const res = await authApi.login(email, password);
    enter(res.data, res.data.user && to?.(res.data.user));
    return res.data.user as User;
  };

  const logout = async () => {
    // Offline, or with a login that ran out, log out still clears this phone.
    await Promise.race([
      Promise.allSettled([disablePush(), authApi.logout()]),
      new Promise((done) => { setTimeout(done, LOGOUT_WAIT_MS); }),
    ]);
    // End the Clerk session too, when there is one. Clearing only the RepRush
    // token would leave Clerk signed in, and the bridge would immediately
    // exchange a fresh session and sign the user straight back in. No time
    // limit here for the same reason.
    await clerkSignOut();
    leaveAccount();
    setUser(null);
  };

  // On a public page a run-out login counts as nobody, or /login would send them straight back.
  const shown = user && !canSend() && isPublicRoute(pathname ?? '') ? null : user;

  return (
    <AuthContext.Provider value={{ user: shown, loading, login, enter, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

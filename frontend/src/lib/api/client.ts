/**
 * The one axios instance every feature file in this folder calls through.
 *
 * Kept apart from the feature files so five squads can add endpoints without
 * meeting here. Load-bearing: the `/api` suffix on the base URL is what nginx
 * routes to the backend, and this file must import none of its siblings.
 */
import axios from 'axios';
import { account, canSend, expireToken, getToken } from '../account';
import { getActiveSession } from '../active-session';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL + '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the stored token as Authorization header
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    // The last lock on the queue: a queued write goes only as the person who made it.
    if (config.headers?.['X-Idempotency-Key'] && !canSend()) return Promise.reject(new Error('its owner is not logged in'));
    const token = getToken();
    if (token) {
      config.headers = config.headers ?? {};
      (config.headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }
  }
  return config;
});

/**
 * Routes that are legitimately used while signed out. A 401 on these is the
 * expected state, not a session expiry, so the interceptor must not bounce.
 *
 * Onboarding is the reason this exists: the whole funnel runs before an account
 * exists and still talks to the API, so a blanket redirect would throw the user
 * out of signup the moment anything 401s.
 */
// `/routine/:code` is a shared-program link. It needs a session to *claim*, but
// it must not be hijacked by the global 401 bounce — that would throw the code
// away. The page sends the visitor to `/login?next=…` itself and comes back.
// `/sign-up` and `/sso-callback` are the signup doors. They are signed-out by
// definition, and the bridge calls the API from them the moment Clerk finishes —
// so a 401 there is the expected state, not an expired session to bounce on.
const PUBLIC_ROUTES = [
  '/login',
  '/onboarding',
  '/welcome',
  '/kitchen-sink',
  '/u',
  '/routine',
  '/sign-in',
  '/sign-up',
  '/sso-callback',
];

export const isPublicRoute = (path: string) =>
  PUBLIC_ROUTES.some((r) => path === r || path.startsWith(`${r}/`));

/** The login ran out: ask for it, then come back here. Never pulls anyone out of a running workout. */
export function askForLogin() {
  const { pathname, search } = window.location;
  if (isPublicRoute(pathname) || pathname.startsWith('/workout/') || getActiveSession()) return;
  window.location.href = `/login?again=1&next=${encodeURIComponent(pathname + search)}`;
}

api.interceptors.response.use(
  (res) => {
    // A queued write is done only when our server says so. A gym's login page answers 200 as
    // well, and counting that as sent loses the set for good. With no `response` on it, it waits.
    if (res.config.headers?.['X-Idempotency-Key'] && (typeof res.data !== 'object' || res.data === null)) {
      return Promise.reject(new Error('the answer was not from our server'));
    }
    return res;
  },
  (err) => {
    // A 401 means the login ran out, and nothing else.
    if (err.response?.status === 401 && typeof window !== 'undefined' && !isPublicRoute(window.location.pathname)) {
      // A late 401 for an older login must not end the new one.
      if (err.config?.headers?.Authorization === `Bearer ${getToken()}`) expireToken();
      // Logging out with a login that has run out is still just logging out.
      // Log out also unsubscribes this phone from push, which must not turn into a login page either.
      // With nobody ever signed in here, nothing ran out: a page is free to say what it likes.
      if (!['/auth/logout', '/push/unsubscribe'].includes(err.config?.url ?? '') && account() !== null) askForLogin();
    }
    return Promise.reject(err);
  },
);

/**
 * Header the outbox stamps on every queued write, so a retry after a lost
 * response cannot write twice. See `common/idempotency.interceptor.ts`.
 */
export const idem = (key?: string) =>
  key ? { headers: { 'X-Idempotency-Key': key } } : undefined;

export default api;

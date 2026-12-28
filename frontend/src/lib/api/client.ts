/**
 * The one axios instance every feature file in this folder calls through.
 *
 * Kept apart from the feature files so five squads can add endpoints without
 * meeting here. Load-bearing: the `/api` suffix on the base URL is what nginx
 * routes to the backend, and this file must import none of its siblings.
 */
import axios from 'axios';
import { getToken } from '../token';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL + '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the stored token as Authorization header
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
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

const isPublicRoute = (path: string) =>
  PUBLIC_ROUTES.some((r) => path === r || path.startsWith(`${r}/`));

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      if (!isPublicRoute(window.location.pathname)) window.location.href = '/login';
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

/**
 * The Profile tab: the person, their health log and the store. Routine calls are
 * spread in from `routines.ts` so callers keep using `profileApi.*`.
 */
import api from './client';
import { routinesApi } from './routines';

// ─── Profile (SPEC §9, §12.2, §12.3) ──────────────────────────────────────────
export const profileApi = {
  // Routine, folder, share, package and custom-exercise calls (`routines.ts`).
  ...routinesApi,

  /** Everything the Profile tab renders, in one call. */
  me: (window?: number) => api.get('/profile/me', { params: { window } }),
  update: (body: Record<string, unknown>) => api.patch('/profile', body),
  statistics: () => api.get('/profile/statistics'),
  publicProfile: (username: string) => api.get(`/profile/u/${encodeURIComponent(username)}`),

  health: (metric: string) => api.get('/profile/health', { params: { metric } }),
  logHealth: (metric: string, value: number, date?: string) =>
    api.post('/profile/health', { metric, value, date }),
  deleteHealth: (metric: string, id: number) => api.delete(`/profile/health/${metric}/${id}`),

  store: () => api.get('/profile/store'),
  buy: (id: string) => api.post('/profile/store/buy', { id }),
};

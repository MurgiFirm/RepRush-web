/**
 * The body-weight log.
 */
import api, { idem } from './client';

// ─── Body Weight ──────────────────────────────────────────────────────────────
export const bodyWeightApi = {
  log: (weightKg: number, note?: string, date?: string, key?: string) =>
    api.post('/body-weight', { weightKg, note, date }, idem(key)),
  getHistory: (days?: number) =>
    api.get('/body-weight/history', { params: { days } }),
  getLatest: () => api.get('/body-weight/latest'),
  deleteEntry: (id: number) => api.delete(`/body-weight/${id}`),
};

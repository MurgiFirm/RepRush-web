/**
 * The Home tab.
 */
import api from './client';

// ─── Home ─────────────────────────────────────────────────────────────────────
export const homeApi = {
  /** Everything the Home tab renders, in one call. */
  summary: () => api.get('/home/summary'),
};

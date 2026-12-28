/**
 * Level, Spark, quests and medals.
 */
import api, { idem } from './client';

// ─── Gamification (SPEC §10) ──────────────────────────────────────────────────
export const gameApi = {
  /** Level, currency, streak, quests and medals — one call for every screen. */
  me: () => api.get('/gamification/me'),
  claim: (key: string, opId?: string) => api.post('/gamification/claim', { key }, idem(opId)),
  equipMedals: (ids: string[]) => api.post('/gamification/medals/equip', { ids }),
};

/**
 * Ranks and leagues.
 */
import api from './client';

// ─── Ranks ────────────────────────────────────────────────────────────────────
export const ranksApi = {
  me: () => api.get('/ranks/me'),
  exercises: () => api.get('/ranks/exercises'),
  bodygraph: () => api.get('/ranks/bodygraph'),
  exercise: (id: string) => api.get(`/ranks/exercise/${encodeURIComponent(id)}`),
  leagues: () => api.get('/ranks/leagues'),
  /** Calculator's `Save Rank` — logs the lift, because ranks derive from sets. */
  record: (body: { exerciseId: string; weightKg: number; reps: number }) =>
    api.post('/ranks/record', body),
  /** Public — onboarding ranks a lift before the account exists. */
  calculate: (body: {
    exerciseId: string;
    weightKg: number;
    reps: number;
    bodyweightKg: number;
    sex?: string;
    age?: number;
  }) => api.post('/ranks/calculate', body),
};

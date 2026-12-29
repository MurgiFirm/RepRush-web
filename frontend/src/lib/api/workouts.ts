/**
 * Workout sessions, sets and history. Writes made during a workout are called
 * by `lib/offline` only, never by a component.
 */
import api, { idem } from './client';

export interface ActiveWorkout { id: number; workoutType: string; startedAt: string; sets: number; lastSetAt: string | null }

// ─── Workouts ─────────────────────────────────────────────────────────────────
export const workoutsApi = {
  startSession: (
    workoutType: string,
    workoutPlanId?: number,
    plan?: unknown,
    key?: string,
    routineId?: number,
    /** `startedAt`, `timeZone`, `clientId`, `sentAt`. Today's server drops what it doesn't know. */
    extra?: object,
  ) =>
    api.post('/workouts/sessions', { workoutType, workoutPlanId, plan, routineId, ...extra }, idem(key)),
  /**
   * The workout still open: the newest one not finished that has a set or began under 12 h ago.
   * SAMPLE: GET /workouts/active. Worked out from the real list, not invented
   */
  active: async () => {
    const { data } = await api.get('/workouts/sessions');
    if (!Array.isArray(data)) throw new Error('not a list of workouts');
    const open = data
      .filter((s: any) => !s.completedAt && (s.sets?.length || Date.now() - new Date(s.startedAt).getTime() < 12 * 3_600_000))
      .sort((a: any, b: any) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
    if (!open) return { data: { session: null as ActiveWorkout | null } };
    const times = (open.sets ?? []).map((s: any) => new Date(s.loggedAt).getTime()).filter(Number.isFinite);
    const session: ActiveWorkout = {
      id: open.id, workoutType: open.workoutType, startedAt: open.startedAt, sets: open.sets?.length ?? 0,
      lastSetAt: times.length ? new Date(Math.max(...times)).toISOString() : null,
    };
    return { data: { session: session as ActiveWorkout | null } };
  },
  /** Throw a workout away with all its sets. */
  bin: (id: number, key?: string) => api.delete(`/workouts/sessions/${id}`, idem(key)),
  /** A saved routine as a startable plan — same shape as `generate`. */
  fromRoutine: (routineId: number) => api.get(`/workouts/from-routine/${routineId}`),
  generate: (params: {
    durationMin?: number;
    difficulty?: string;
    equipment?: string;
    muscles?: string;
  }) => api.get('/workouts/generate', { params }),
  /** Last session's actual sets for one exercise — the tracker's PREV column. */
  /** One exercise's whole history, per session and per set. */
  progress: (exerciseId: string) => api.get(`/workouts/progress/${encodeURIComponent(exerciseId)}`),
  getPrevious: (exerciseId: string) => api.get(`/workouts/previous/${encodeURIComponent(exerciseId)}`),
  getSessions: () => api.get('/workouts/sessions'),
  getSessionHistory: () => api.get('/workouts/sessions/history'),
  getSession: (id: number) => api.get(`/workouts/sessions/${id}`),
  getSessionSummary: (id: number) => api.get(`/workouts/sessions/${id}/summary`),
  getExercises: () => api.get('/workouts/exercises'),
  getExerciseHistory: (name: string) => api.get('/workouts/exercises/history', { params: { name } }),
  completeSession: (id: number, finish?: object, key?: string) =>
    api.patch(`/workouts/sessions/${id}/complete`, finish ?? {}, idem(key)),
  resetSession: (id: number) =>
    api.delete(`/workouts/sessions/${id}`),
  logSet: (sessionId: number, data: any, key?: string) =>
    api.post(`/workouts/sessions/${sessionId}/sets`, data, idem(key)),
  deleteSet: (id: number, key?: string) => api.delete(`/workouts/sets/${id}`, idem(key)),
  getHeatmap: (year?: number) =>
    api.get('/workouts/heatmap', { params: { year } }),
  getPRs: () => api.get('/workouts/prs'),
  createPR: (data: any) => api.post('/workouts/prs', data),
  getLastValues: (workoutType: string) =>
    api.get(`/workouts/last-values/${encodeURIComponent(workoutType)}`),
};

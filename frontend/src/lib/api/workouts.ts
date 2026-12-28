/**
 * Workout sessions, sets and history. Writes made during a workout are called
 * by `lib/offline` only, never by a component.
 */
import api, { idem } from './client';

// ─── Workouts ─────────────────────────────────────────────────────────────────
export const workoutsApi = {
  startSession: (
    workoutType: string,
    workoutPlanId?: number,
    plan?: unknown,
    key?: string,
    routineId?: number,
  ) =>
    api.post('/workouts/sessions', { workoutType, workoutPlanId, plan, routineId }, idem(key)),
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

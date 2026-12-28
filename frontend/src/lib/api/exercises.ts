/**
 * The exercise catalog and assigned exercise plans.
 */
import api from './client';

// ─── Exercises ────────────────────────────────────────────────────────────────
export const exercisesApi = {
  /** The 873-exercise catalog. Public, and cached by the picker. */
  catalog: (params?: { q?: string; muscle?: string; equipment?: string }) =>
    api.get('/exercises/catalog', { params }),
  catalogExercise: (id: string) => api.get(`/exercises/catalog/${encodeURIComponent(id)}`),
  getMyPlans: () => api.get('/exercises/my-plans'),
  getAllPlans: () => api.get('/exercises/plans'),
  getPlan: (id: number) => api.get(`/exercises/plans/${id}`),
  updateWeights: (planId: number, customWeights: Record<string, number>) =>
    api.patch(`/exercises/my-plans/${planId}/weights`, { customWeights }),
};

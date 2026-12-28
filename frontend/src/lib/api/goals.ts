/**
 * Bodyweight and lift goals.
 */
import api from './client';

// ─── Goals ────────────────────────────────────────────────────────────────────
export const goalsApi = {
  list: () => api.get('/goals'),
  create: (data: { type: 'bodyweight' | 'lift'; exerciseName?: string; targetValue: number }) =>
    api.post('/goals', data),
  remove: (id: number) => api.delete(`/goals/${id}`),
};

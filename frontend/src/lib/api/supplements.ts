/**
 * Supplements, and creatine which still has its own endpoints.
 */
import api from './client';

// ─── Creatine ─────────────────────────────────────────────────────────────────
export const creatineApi = {
  logDose: (amountGrams: number, note?: string, date?: string) =>
    api.post('/creatine', { amountGrams, note, date }),
  getToday: () => api.get('/creatine/today'),
  getByDate: (date: string) => api.get('/creatine/by-date', { params: { date } }),
  getHistory: (days?: number) =>
    api.get('/creatine/history', { params: { days } }),
  deleteLog: (id: number) => api.delete(`/creatine/${id}`),
};

// ─── Supplements ──────────────────────────────────────────────────────────────
export const supplementsApi = {
  list: () => api.get('/supplements'),
  add: (data: { name: string; unit?: string; defaultDose?: number; dailyTarget?: number; color?: string }) =>
    api.post('/supplements', data),
  update: (id: number, data: { name?: string; unit?: string; defaultDose?: number; dailyTarget?: number; color?: string }) =>
    api.patch(`/supplements/${id}`, data),
  remove: (id: number) => api.delete(`/supplements/${id}`),
  getToday: () => api.get('/supplements/today'),
  getByDate: (date: string) => api.get('/supplements/by-date', { params: { date } }),
  logDose: (id: number, amount: number, date?: string) => api.post(`/supplements/${id}/log`, { amount, date }),
  updateLog: (logId: number, amount: number) => api.patch(`/supplements/log/${logId}`, { amount }),
  deleteLog: (logId: number) => api.delete(`/supplements/log/${logId}`),
  getHeatmap: (year?: number) => api.get('/supplements/heatmap', { params: { year } }),
};

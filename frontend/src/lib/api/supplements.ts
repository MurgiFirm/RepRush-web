/**
 * Supplements, and creatine which still has its own endpoints.
 */
import api from './client';
import { sample } from '../sample';
import { creatine, saveSchedule, scheduleOf } from '../sample/supplements';

/** `remindAt` is a time on the phone, `"21:00"`. */
export type Schedule = { when: 'daily' | 'training'; remindAt: string | null };
export type Plan = { id: number; name: string; unit: string; amount: number; takenToday: number; logIds: number[]; schedule: Schedule };

type Row = {
  id: number;
  name: string;
  unit: string;
  defaultDose: number | null;
  totalToday?: number;
  logs?: { id: number }[];
};

const toPlan = (s: Row): Plan => ({
  id: s.id,
  name: s.name,
  unit: s.unit,
  amount: s.defaultDose ?? 1,
  takenToday: s.totalToday ?? 0,
  logIds: (s.logs ?? []).map((l) => l.id),
  schedule: scheduleOf(s.id), // SAMPLE: supplements.schedule
});

// ─── Creatine ─────────────────────────────────────────────────────────────────
export const creatineApi = {
  logDose: (amountGrams: number, note?: string, date?: string) =>
    api.post('/creatine', { amountGrams, note, date }),
  getToday: () => api.get('/creatine/today'),
  getByDate: (date: string) => api.get('/creatine/by-date', { params: { date } }),
  getHistory: (days?: number) =>
    api.get('/creatine/history', { params: { days } }),
  deleteLog: (id: number) => api.delete(`/creatine/${id}`),
  // SAMPLE: creatine reminder time
  reminder: () => sample({ remindAt: creatine().remindAt }),
  // SAMPLE: creatine reminder time
  setReminder: async (remindAt: string | null) => {
    const res = await sample({ remindAt });
    creatine().remindAt = remindAt;
    return res;
  },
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

  plans: async (): Promise<{ data: Plan[] }> => ({ data: (await api.get<Row[]>('/supplements/today')).data.map(toPlan) }),
  addPlan: async (p: { name: string; unit: string; amount: number; schedule: Schedule }): Promise<{ data: Plan }> => {
    const { data } = await api.post<Row>('/supplements', { name: p.name, unit: p.unit, defaultDose: p.amount });
    saveSchedule(data.id, p.schedule); // SAMPLE: supplements.schedule
    return { data: toPlan(data) };
  },
  // SAMPLE: supplements.schedule
  setSchedule: async (id: number, s: Schedule): Promise<{ data: Schedule }> => {
    const res = await sample(s);
    saveSchedule(id, s);
    return res;
  },
};

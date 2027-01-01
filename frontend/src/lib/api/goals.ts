/**
 * Bodyweight and lift goals.
 */
import api from './client';
import { localDay } from '../local-day';
import { sample } from '../sample';
import { buildGoal, goalList } from '../sample/goals';

/** A goal as `contracts/strength.md` 6 has it. */
export type Goal = {
  id: number;
  type: 'lift' | 'bodyweight' | 'consistency';
  /** In kg; a screen showing pounds builds its own from `weightKg` and `reps`. */
  title: string;
  status: 'active' | 'achieved' | 'missed' | 'removed';
  unit: 'kg' | 'reps' | 'days';
  startValue: number;
  current: number;
  targetValue: number;
  percent: number;
  weightKg: number | null;
  reps: number | null;
  direction: 'up' | 'down' | 'hold' | null;
  perWeek: number | null;
  weeks: number | null;
  thisWeek: { done: number; of: number; number: number } | null;
  exerciseId: string | null;
  exerciseName: string | null;
  createdDay: string;
  targetDate: string | null;
  daysLeft: number | null;
  achievedDay: string | null;
  endedDay: string | null;
  forecast: { onTrack: boolean | null; expectedDay: string | null; valueAtTarget: number | null } | null;
  series: { day: string; value: number }[];
  achieved: boolean;
  achievedAt: string | null;
  createdAt: string;
};

export type NewGoal =
  | { type: 'lift'; exerciseId: string; weightKg: number; reps: number; targetDate: string }
  | { type: 'bodyweight'; direction: 'up' | 'down' | 'hold'; weightKg: number; targetDate: string }
  | { type: 'consistency'; perWeek: number; weeks: number };

const last = '9999-99-99';

// ─── Goals ────────────────────────────────────────────────────────────────────
export const goalsApi = {
  list: () => api.get('/goals'),
  create: (data: { type: 'bodyweight' | 'lift'; exerciseName?: string; targetValue: number }) =>
    api.post('/goals', data),
  remove: (id: number) => api.delete(`/goals/${id}`),

  /** Soonest date first, no date last. */
  // SAMPLE: GET /goals?status=active
  active: () =>
    sample(goalList().filter((g) => g.status === 'active')
      .sort((a, b) => (a.targetDate ?? last).localeCompare(b.targetDate ?? last))),
  /** Achieved, missed and removed. Newest first. */
  // SAMPLE: GET /goals?status=past
  past: () =>
    sample(goalList().filter((g) => g.status !== 'active')
      .sort((a, b) => (b.endedDay ?? '').localeCompare(a.endedDay ?? ''))),
  /** Rejects with the server's refusal shape; `now` is what `buildGoal` asks for. */
  // SAMPLE: POST /goals
  add: async (g: NewGoal, now: { current: number; name: string }): Promise<{ data: Goal }> => {
    await sample(null); // wait first, so two quick taps cannot both pass the limit
    const goals = goalList();
    const made = buildGoal(g, now, localDay(), goals.filter((x) => x.status === 'active').length,
      Math.max(0, ...goals.map((x) => x.id)) + 1);
    goals.push(made);
    return { data: structuredClone(made) };
  },
  /** A running goal moves to past as removed; a past one goes for good. */
  // SAMPLE: DELETE /goals/:id
  end: async (id: number): Promise<{ data: { message: string } }> => {
    const res = await sample({ message: 'Goal removed' });
    const goals = goalList();
    const i = goals.findIndex((g) => g.id === id);
    if (goals[i]?.status === 'active') goals[i] = { ...goals[i], status: 'removed', endedDay: localDay(), daysLeft: null };
    else if (i >= 0) goals.splice(i, 1);
    return res;
  },
};

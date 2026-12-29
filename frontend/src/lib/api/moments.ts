/**
 * Things a person must see once: a goal reached, a streak lost, a league moved
 * (`contracts/strength.md` 7). Imported by its own path: `@/lib/api/moments`.
 */
import type { Rank } from '../ranks';
import { sample } from '../sample';
import { takeMoment } from '../sample/moments';
import type { Goal } from './goals';

type Of<K extends string, D> = { kind: K; key: string; data: D };

export type Moment =
  | Of<'goal_reached', { goal: Goal }>
  | Of<'league_result', { week: string; league: string; position: number; size: number; lp: number; movement: 'up' | 'down' | 'stay'; now: string }>
  | Of<'streak_lost', { days: number; best: number; lastDay: string }>
  | Of<'freeze_used', { day: string; left: number; streak: number }>
  | Of<'goal_missed', { goal: Goal }>
  | Of<'rank_slipping', { muscleId: string; label: string; rank: Rank; days: number; exerciseId: string; exerciseName: string; others: number }>;

export const momentsApi = {
  /** Takes one: asking marks it shown. `kinds` limits what may come back. */
  // SAMPLE: POST /moments/take
  take: async (kinds?: string[]): Promise<{ data: { moment: Moment | null } }> => {
    await sample(null); // first, so a "fail" tester does not lose the moment
    return { data: { moment: takeMoment(kinds) } };
  },
};

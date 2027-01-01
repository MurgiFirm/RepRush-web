/**
 * One sample of each once-only moment (`contracts/strength.md` 7), saying what
 * the design says. `lib/api/moments.ts` is the only reader.
 */
import type { Moment } from '../api/moments';
import { addDays, localDay } from '../local-day';
import { seedGoals } from './goals';

/** A tester's list of what to see next, e.g. `streak_lost,freeze_used`. */
const KEY = 'reprush.moment';

/** ISO week, e.g. `2026-W52`: it belongs to the year holding its Thursday. */
function isoWeek(day: string): string {
  const thursday = new Date(`${day}T00:00:00Z`);
  thursday.setUTCDate(thursday.getUTCDate() + 3 - ((thursday.getUTCDay() + 6) % 7));
  const week = Math.floor((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 604_800_000) + 1;
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function make(token: string, today: string): Moment | null {
  const ago = (n: number) => addDays(today, -n);
  const bench = seedGoals(today)[0];
  const [kind, variant] = token.split(':');
  switch (kind) {
    case 'goal_reached':
      return {
        kind, key: `goal_reached:${bench.id}`,
        data: {
          goal: {
            ...bench, status: 'achieved', current: 100, percent: 100, targetDate: addDays(today, 5), daysLeft: 5,
            achievedDay: today, endedDay: today, achieved: true, achievedAt: `${today}T12:00:00.000Z`,
          },
        },
      };
    case 'league_result': {
      const down = variant === 'down';
      return {
        kind, key: `league_result:${isoWeek(ago(7))}`,
        data: {
          week: isoWeek(ago(7)), league: 'Iron', size: 30,
          position: down ? 28 : 4, lp: down ? 20 : 340, movement: down ? 'down' : 'up', now: down ? 'Copper' : 'Steel',
        },
      };
    }
    case 'streak_lost':
      return { kind, key: `streak_lost:${ago(3)}`, data: { days: 12, best: 19, lastDay: ago(3) } };
    case 'freeze_used': {
      // The last Thursday before today.
      const day = ago(((new Date(`${today}T00:00:00Z`).getUTCDay() + 2) % 7) + 1);
      return { kind, key: `freeze_used:${day}`, data: { day, left: 1, streak: 12 } };
    }
    case 'goal_missed':
      return {
        kind, key: `goal_missed:${bench.id}`,
        data: { goal: { ...bench, status: 'missed', targetDate: ago(1), daysLeft: null, endedDay: ago(1), forecast: null } },
      };
    case 'rank_slipping':
      return {
        kind, key: `rank_slipping:hamstrings:${ago(26)}`,
        data: {
          muscleId: 'hamstrings', label: 'Hamstrings', rank: { tier: 'gold', division: 2, lp: 40, percentile: 54 },
          days: 26, exerciseId: 'Barbell_Deadlift', exerciseName: 'Deadlift', others: 2,
        },
      };
    default:
      return null;
  }
}

/** The first listed moment whose kind is allowed, taken off the list so it is seen once. */
export function takeMoment(kinds?: string[]): Moment | null {
  try {
    const list = (window.localStorage.getItem(KEY) ?? '').split(',').map((t) => t.trim()).filter(Boolean);
    const today = localDay();
    for (let i = 0; i < list.length; i++) {
      const moment = make(list[i], today);
      if (!moment || (kinds && !kinds.includes(moment.kind))) continue;
      list.splice(i, 1);
      if (list.length) window.localStorage.setItem(KEY, list.join(','));
      else window.localStorage.removeItem(KEY);
      return moment;
    }
  } catch { /* storage switched off */ }
  return null;
}

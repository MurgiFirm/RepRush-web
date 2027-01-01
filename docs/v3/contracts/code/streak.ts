/**
 * The streak rule, on its own so Home, Profile, Social, Push and quests all call the same one.
 *
 * Derived by walking the days somebody trained, never stored: a workout done
 * offline two days ago mends the streak, and gives back the freeze it cost,
 * the moment it syncs.
 *
 * Callers pass *days* (`sessionDay` in `common/day.ts`), never Dates. Turning
 * an instant into a day needs a time zone, and that decision is made once, there.
 */
import { addDays, diffDays } from '../common/day';

/** One freeze is earned on every seventh day of a run, and two is the most anyone holds. */
export const FREEZE_EVERY_DAYS = 7;
export const MAX_FREEZES = 2;

export interface Streak {
  /** Days trained in the run that is still alive. 0 once it is lost. */
  current: number;
  best: number;
  /** Freezes left now. */
  freezes: number;
  /** Every day a freeze paid for, oldest first. */
  covered: string[];
  /** The run that ended most recently. Null while a run is alive, or if there never was one. */
  lost: { days: number; lastDay: string } | null;
}

/** A finished workout that counts. Rank Calculator entries are stored as untracked sessions and do not. */
export const countsAsTraining = (s: { completedAt?: Date | string | null; tracked?: boolean | null }) =>
  !!s.completedAt && s.tracked !== false;

/**
 * A freeze covers a single missed day. It is spent as soon as that day is over,
 * not when training resumes, so the number on screen is what is really left.
 * Two missed days in a row end the run even with two freezes (SPEC §10).
 */
export function streakWithFreezes(trained: string[], today: string): Streak {
  const days = Array.from(new Set(trained)).sort();
  const covered: string[] = [];
  let run = 0;
  let best = 0;
  let freezes = 0;
  let previous: string | null = null;

  for (const day of days) {
    const gap = previous === null ? 0 : diffDays(previous, day);
    if (gap === 2 && freezes > 0) {
      freezes--;
      covered.push(addDays(previous, 1));
    } else if (gap > 1) {
      run = 0;
      freezes = 0; // banked inside a run, lost with it
    }
    run++;
    best = Math.max(best, run);
    if (run % FREEZE_EVERY_DAYS === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
    previous = day;
  }
  if (previous === null) return { current: 0, best: 0, freezes: 0, covered, lost: null };

  // Today being empty breaks nothing: it is not over. A negative gap is somebody
  // who trained "tomorrow" and then flew west, and is fine.
  const gap = diffDays(previous, today);
  if (gap <= 1) return { current: run, best, freezes, covered, lost: null };
  if (gap === 2 && freezes > 0) {
    covered.push(addDays(previous, 1));
    return { current: run, best, freezes: freezes - 1, covered, lost: null };
  }
  return { current: 0, best, freezes: 0, covered, lost: { days: run, lastDay: previous } };
}

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const ok = (cond: boolean, msg: string) => {
    if (!cond) throw new Error(`streak: ${msg}`);
  };
  const day = (n: number) => addDays('2026-08-01', n);
  const span = (n: number) => Array.from({ length: n }, (_, i) => day(i));
  const at = (days: string[], n: number) => streakWithFreezes(days, day(n));

  ok(at([], 0).current === 0 && at([], 0).lost === null, 'no training is not a lost streak');
  ok(at([day(0)], 0).current === 1, 'training today is a 1-day streak');
  ok(at([day(0), day(0)], 0).current === 1, 'two workouts in a day are one streak day');
  ok(at([day(0)], 1).current === 1, 'yesterday still counts');
  ok(at([day(1)], 0).current === 1, 'flying west does not break it');
  ok(at([day(0)], 2).current === 0, 'a missed day with no freeze ends it');
  ok(at([day(0)], 2).lost.lastDay === day(0) && at([day(0)], 2).lost.days === 1, 'and says what was lost');

  ok(at(span(6), 5).freezes === 0 && at(span(7), 6).freezes === 1, 'the seventh day earns a freeze');
  ok(at(span(28), 27).freezes === MAX_FREEZES, 'two at most');

  // The freeze is spent the morning after, before any new workout.
  const frozen = at(span(7), 8);
  ok(frozen.current === 7 && frozen.freezes === 0 && frozen.covered.join() === day(7), 'spent as soon as the day is missed');
  const mended = at([...span(7), day(8)], 8);
  ok(mended.current === 8 && mended.freezes === 0 && mended.covered.join() === day(7), 'and the run goes on');
  ok(at(span(14), 16).current === 0, 'two missed days end it even with two freezes');

  // The workout from the missed day syncs late: the freeze comes back.
  const late = at([...span(7), day(7), day(8)], 8);
  ok(late.current === 9 && late.freezes === 1 && late.covered.length === 0, 'a late workout returns the freeze');
  ok(at([...span(7), day(12), day(14)], 14).current === 1, 'a new run starts with no freezes');
  ok(at(span(9), 20).best === 9, 'best survives losing it');

  ok(!countsAsTraining({ completedAt: new Date(), tracked: false }), 'calculator entries do not count');
  ok(countsAsTraining({ completedAt: new Date(), tracked: null }), 'old rows do');
  return 'streak ok';
};

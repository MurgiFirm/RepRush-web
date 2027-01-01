/**
 * What a goal's numbers mean. Pure: no database, no clock, every day passed in.
 *
 * A goal stores only what the person chose plus where they started. Everything
 * shown (status, percent, forecast) is worked out here on read, so a workout
 * that syncs late can still turn "missed" into "done" on the day it happened.
 * The one stored result is `achievedAt`: once reached, a goal stays reached,
 * even if the set behind it is edited later.
 */
import { addDays, dayKey, diffDays } from '../common/day';
import { REP_CAP } from '../ranks/e1rm';

export type Direction = 'up' | 'down' | 'hold';
export type GoalStatus = 'active' | 'achieved' | 'missed' | 'removed';

/** One value for one day, oldest first. */
export interface Point {
  day: string;
  value: number;
}

/** A goal with its storage details removed. */
export interface Plan {
  kind: 'number' | 'hold' | 'count';
  /** 'number' only. */
  direction: 'up' | 'down';
  /** True for lifts: a lighter day does not undo a best. False for bodyweight, which is simply what it is now. */
  keepsBest: boolean;
  start: number;
  target: number;
  createdDay: string;
  /** Null for goals made before v3, which never run out. */
  targetDay: string | null;
  /** 'hold' only, kg either side. */
  band: number;
}

export interface Reading {
  current: number;
  percent: number;
  reachedDay: string | null;
  /** The day has passed without it. */
  over: boolean;
  onTrack: boolean | null;
  expectedDay: string | null;
  valueAtTarget: number | null;
}

/** Forecasts need this much to stand on. Less is a guess dressed as a number. */
const MIN_POINTS = 3;
const MIN_SPAN_DAYS = 14;
const LOOK_BACK_DAYS = 56;
const FURTHEST_DAYS = 730;
/** A held weight must have been checked this recently to count. */
const HOLD_FRESH_DAYS = 14;

/** A single is its own weight. Ranks use plain Epley, which would call a 100 kg single 103.3. */
export const maxOf = (weightKg: number, reps: number) =>
  reps <= 1 ? weightKg : weightKg * (1 + Math.min(reps, REP_CAP) / 30);

export const bandOf = (targetKg: number) => Math.max(1, Math.round(targetKg * 0.015 * 10) / 10);

const clamp = (n: number) => Math.max(0, Math.min(100, Math.floor(n + 1e-9)));

/** Straight line through the recent points, or null when there is too little to go on. */
export function trend(points: Point[], today: string): { perDay: number; at: (day: string) => number } | null {
  const recent = points.filter((p) => diffDays(p.day, today) <= LOOK_BACK_DAYS);
  if (recent.length < MIN_POINTS) return null;
  const x0 = recent[0].day;
  const xs = recent.map((p) => diffDays(x0, p.day));
  if (xs[xs.length - 1] < MIN_SPAN_DAYS) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = recent.reduce((a, p) => a + p.value, 0) / recent.length;
  const top = recent.reduce((a, p, i) => a + (xs[i] - mx) * (p.value - my), 0);
  const perDay = top / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return { perDay, at: (day) => my + perDay * (diffDays(x0, day) - mx) };
}

/**
 * @param points 'number': best value of each day. 'hold': weights. 'count': one point per training day, value 1.
 *               May start before the goal did: the forecast uses the older ones, reaching the target does not.
 */
export function read(plan: Plan, points: Point[], today: string): Reading {
  const { kind, target, start, createdDay, targetDay } = plan;
  const since = points.filter((p) => p.day >= createdDay && (!targetDay || p.day <= targetDay));
  const over = !!targetDay && today > targetDay;
  const none = { onTrack: null, expectedDay: null, valueAtTarget: null };

  if (kind === 'count') {
    const done = since.length;
    const reachedDay = since[target - 1]?.day ?? null;
    const elapsed = Math.max(1, diffDays(createdDay, today) + 1);
    const total = diffDays(createdDay, targetDay) + 1;
    const pace = done / Math.min(elapsed, total);
    const left = pace > 0 ? Math.ceil((target - done) / pace) : Infinity;
    return {
      current: done,
      percent: clamp((done / target) * 100),
      reachedDay,
      over,
      // The first week proves nothing, so it says nothing.
      onTrack: reachedDay ? true : elapsed < 7 ? null : pace * total >= target,
      expectedDay: reachedDay || elapsed < 7 || left > FURTHEST_DAYS ? null : addDays(today, left),
      valueAtTarget: elapsed < 7 ? null : Math.round(pace * total),
    };
  }

  const latest = points.length ? points[points.length - 1].value : start;

  if (kind === 'hold') {
    const inBand = (v: number) => Math.abs(v - target) <= plan.band + 1e-9;
    const last = since[since.length - 1];
    const held = !!last && inBand(last.value) && diffDays(last.day, targetDay) <= HOLD_FRESH_DAYS;
    const total = Math.max(1, diffDays(createdDay, targetDay));
    return {
      current: latest,
      percent: clamp((diffDays(createdDay, today) / total) * 100),
      // Holding is only done once the time is up.
      reachedDay: over && held ? targetDay : null,
      over,
      ...none,
      onTrack: inBand(latest),
    };
  }

  const reached = (v: number) => (plan.direction === 'up' ? v >= target - 1e-9 : v <= target + 1e-9);
  const current = plan.keepsBest ? Math.max(start, ...since.map((p) => p.value)) : latest;
  const line = trend(points, today);
  const slopeOk = line && (plan.direction === 'up' ? line.perDay > 0 : line.perDay < 0);
  const daysLeft = slopeOk ? Math.ceil((target - line.at(today)) / line.perDay) : Infinity;
  const valueAtTarget = line && targetDay ? Math.round(line.at(targetDay) * 10) / 10 : null;
  return {
    current,
    percent: target === start ? (reached(current) ? 100 : 0) : clamp(((current - start) / (target - start)) * 100),
    reachedDay: since.find((p) => reached(p.value))?.day ?? null,
    over,
    onTrack: valueAtTarget === null ? null : reached(valueAtTarget),
    expectedDay: daysLeft <= FURTHEST_DAYS ? addDays(today, Math.max(0, daysLeft)) : null,
    valueAtTarget,
  };
}

export function statusOf(removed: boolean, achieved: boolean, r: Pick<Reading, 'reachedDay' | 'over'>): GoalStatus {
  if (removed) return 'removed';
  if (achieved || r.reachedDay) return 'achieved';
  return r.over ? 'missed' : 'active';
}

/** At most `max` points for a chart, always keeping the last one. */
export function thin(points: Point[], max = 60): Point[] {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

/** Best value of each day, oldest first. */
export function bestPerDay(rows: { at: Date; zone: string; value: number }[]): Point[] {
  const by = new Map<string, number>();
  for (const r of rows) {
    const day = dayKey(r.at, r.zone);
    by.set(day, Math.max(by.get(day) ?? -Infinity, r.value));
  }
  return Array.from(by, ([day, value]) => ({ day, value })).sort((a, b) => (a.day < b.day ? -1 : 1));
}

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const eq = (got: unknown, want: unknown, what: string) => {
    if (got !== want) throw new Error(`goals: ${what}: expected ${want}, got ${got}`);
  };
  const d = (n: number) => addDays('2026-08-01', n);
  const plan = (p: Partial<Plan>): Plan => ({
    kind: 'number', direction: 'up', keepsBest: true, start: 80, target: 100, createdDay: d(0), targetDay: d(60), band: 0, ...p,
  });
  const pts = (...v: [number, number][]): Point[] => v.map(([n, value]) => ({ day: d(n), value }));

  eq(maxOf(100, 1), 100, 'a single is its own weight');
  eq(Math.round(maxOf(100, 20)), 140, 'reps stop counting at 12');

  // Up: percent runs from the start, not from zero.
  const up = read(plan({}), pts([1, 82], [10, 90], [12, 88]), d(20));
  eq(up.percent, 50, 'half way from 80 to 100');
  eq(up.current, 90, 'a lighter day does not take progress away');
  eq(statusOf(false, false, up), 'active', 'still going');
  eq(read(plan({}), pts([1, 100]), d(2)).reachedDay, d(1), 'reached early, on the day it happened');
  eq(statusOf(false, false, read(plan({}), pts([1, 90]), d(61))), 'missed', 'the day after the date');
  eq(statusOf(false, false, read(plan({}), pts([1, 90]), d(60))), 'active', 'the date itself still counts');
  eq(statusOf(false, false, read(plan({}), pts([70, 105]), d(71))), 'missed', 'too late is missed');
  eq(statusOf(false, false, read(plan({}), pts([59, 100]), d(65))), 'achieved', 'a late sync of an in-time set');
  eq(statusOf(false, true, read(plan({}), pts([1, 90]), d(61))), 'achieved', 'once reached, always reached');
  eq(read(plan({}), pts([-5, 120]), d(1)).reachedDay, null, 'lifts from before the goal do not finish it');
  eq(statusOf(false, false, read(plan({ targetDay: null }), pts([1, 90]), d(900))), 'active', 'old goals never run out');

  // Down fills the same way, and going the wrong way is 0, not negative.
  const down = plan({ direction: 'down', keepsBest: false, start: 90, target: 80 });
  eq(read(down, pts([5, 85]), d(6)).percent, 50, 'half way down');
  eq(read(down, pts([5, 93]), d(6)).percent, 0, 'wrong way');
  eq(read(down, pts([5, 82], [9, 86]), d(10)).percent, 40, 'weight that came back counts as it is');
  eq(read(down, pts([5, 79.5]), d(6)).percent, 100, 'past it');
  eq(read(plan({ keepsBest: false }), pts([5, 90], [9, 85]), d(10)).percent, 25, 'gaining weight reads the scale of today');

  // Hold.
  const hold = plan({ kind: 'hold', start: 80, target: 80, band: bandOf(80) });
  eq(bandOf(80), 1.2, 'band is 1.5%');
  eq(read(hold, pts([30, 81]), d(30)).percent, 50, 'holding fills with time');
  eq(statusOf(false, false, read(hold, pts([55, 81]), d(61))), 'achieved', 'inside the band at the end');
  eq(statusOf(false, false, read(hold, pts([55, 83]), d(61))), 'missed', 'outside it');
  eq(statusOf(false, false, read(hold, pts([10, 80]), d(61))), 'missed', 'not checked in the last two weeks');

  // Consistency: 4 a week for 2 weeks is 8 days.
  const count = plan({ kind: 'count', start: 0, target: 8, targetDay: d(13) });
  const days = (...n: number[]) => pts(...n.map((x) => [x, 1] as [number, number]));
  eq(read(count, days(0, 1, 2, 3), d(6)).percent, 50, 'four of eight');
  eq(read(count, days(0, 1, 2, 3), d(6)).onTrack, true, 'exactly on pace');
  eq(read(count, days(0), d(9)).onTrack, false, 'behind');
  eq(read(count, days(0, 1, 2, 3, 4, 5, 6, 7), d(8)).reachedDay, d(7), 'the eighth day finishes it');

  // Forecast.
  const steady = read(plan({}), pts([0, 80], [10, 84], [20, 88]), d(20));
  eq(steady.expectedDay, d(50), 'four kilos every ten days');
  eq(steady.onTrack, true, 'in time');
  eq(read(plan({ targetDay: d(40) }), pts([0, 80], [10, 84], [20, 88]), d(20)).onTrack, false, 'not in time');
  eq(read(plan({}), pts([0, 80], [3, 90], [6, 95]), d(6)).expectedDay, null, 'a week is not a trend');
  eq(read(plan({}), pts([0, 88], [10, 84], [20, 80]), d(20)).expectedDay, null, 'going the wrong way has no date');

  const long = Array.from({ length: 200 }, (_, i) => ({ day: d(i), value: i }));
  eq(thin(long).length, 60, 'charts stay small');
  eq(thin(long)[59].value, 199, 'and keep today');
  return 'goals ok';
};

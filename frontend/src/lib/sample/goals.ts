/**
 * Goals, until the server has the v3 ones (`contracts/strength.md` 6).
 *
 * One list for each login, in memory, gone on reload. Every date is worked out
 * from today, so the sample never goes stale. `lib/api/goals.ts` is the only reader of the list.
 */
import { sampleError } from '../api/errors';
import type { Goal, NewGoal } from '../api/goals';
import { addDays, diffDays, isDayKey, localDay } from '../local-day';
import { maxOf } from '../ranks';
import { perAccount } from './per-account';

const MAX_ACTIVE = 10;
/** Three years, the furthest a goal can be set. */
const FURTHEST_DAYS = 1095;

const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const SQUAT = 'Barbell_Squat';

/** A goal with nothing filled in but what every goal has. */
function blank(id: number, type: Goal['type'], title: string, createdDay: string): Goal {
  return {
    id, type, title, status: 'active', unit: 'kg', startValue: 0, current: 0, targetValue: 0, percent: 0,
    weightKg: null, reps: null, direction: null, perWeek: null, weeks: null, thisWeek: null,
    exerciseId: null, exerciseName: null, createdDay, targetDate: null, daysLeft: null,
    achievedDay: null, endedDay: null, forecast: null, series: [], achieved: false, achievedAt: null,
    createdAt: `${createdDay}T12:00:00.000Z`,
  };
}

const liftTitle = (name: string, weightKg: number, reps: number) =>
  weightKg === 0 ? `${name} ${reps} ${reps === 1 ? 'rep' : 'reps'}` : `${name} ${weightKg} kg${reps > 1 ? ` × ${reps}` : ''}`;

/** How far from `start` to `target`, 0 to 100. Signs cancel, so losing weight fills the same way as gaining. */
export function percentOf(start: number, current: number, target: number): number {
  if (target === start) return current === target ? 100 : 0;
  return Math.max(0, Math.min(100, Math.floor(((current - start) / (target - start)) * 100 + 1e-9)));
}

const bad = () => sampleError('goal_invalid', "Something in that goal doesn't add up. Check the numbers.");
const within = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi;
const whole = (n: number, lo: number, hi: number) => Number.isInteger(n) && within(n, lo, hi);

/**
 * What `POST /goals` would answer, or throws its refusal. Pure.
 *
 * @param now `current` is the estimated max in kg for a lift (reps for a weight of 0), or the bodyweight
 * @param active how many goals are already running
 */
export function buildGoal(input: NewGoal, now: { current: number; name: string }, today: string, active = 0, id = 1): Goal {
  if (active >= MAX_ACTIVE) throw sampleError('goal_limit', 'Ten goals at once is plenty. Finish or remove one first.');

  if (input.type === 'consistency') {
    const { perWeek, weeks } = input;
    if (!whole(perWeek, 1, 7) || !whole(weeks, 1, 52)) throw bad();
    const targetDate = addDays(today, weeks * 7 - 1);
    return {
      ...blank(id, 'consistency', `Train ${perWeek} ${perWeek === 1 ? 'day' : 'days'} a week`, today),
      unit: 'days', targetValue: perWeek * weeks, perWeek, weeks, targetDate,
      daysLeft: diffDays(today, targetDate), thisWeek: { done: 0, of: perWeek, number: 1 },
    };
  }

  const { targetDate, weightKg } = input;
  const ahead = isDayKey(targetDate) ? diffDays(today, targetDate) : NaN; // NaN is never within
  if (!within(ahead, 1, FURTHEST_DAYS)) throw sampleError('goal_date', 'Pick a day from tomorrow to three years from now.');

  const dated = (type: Goal['type'], title: string, target: number): Goal => ({
    ...blank(id, type, title, today),
    startValue: now.current, current: now.current, targetValue: target,
    percent: percentOf(now.current, now.current, target),
    weightKg, targetDate, daysLeft: ahead, series: [{ day: today, value: now.current }],
  });

  if (input.type === 'bodyweight') {
    const { direction } = input;
    if (!within(weightKg, 25, 400) || !['up', 'down', 'hold'].includes(direction)) throw bad();
    if ((direction === 'up' && now.current >= weightKg) || (direction === 'down' && now.current <= weightKg))
      throw sampleError('already_there', 'You\'re already there. Pick "Hold" to stay there.');
    const title = direction === 'hold' ? `Hold ${weightKg} kg` : `Weigh ${weightKg} kg`;
    // A held weight fills with time, so it starts empty.
    return { ...dated('bodyweight', title, weightKg), direction, ...(direction === 'hold' && { percent: 0 }) };
  }

  const { exerciseId, reps } = input;
  const bodyOnly = weightKg === 0;
  if (!exerciseId || !within(weightKg, 0, 1000) || !whole(reps, 1, bodyOnly ? 100 : 12)) throw bad();
  const target = bodyOnly ? reps : maxOf(weightKg, reps);
  if (now.current >= target - 1e-9) throw sampleError('already_there', "You've already done that. Aim higher.");
  return {
    ...dated('lift', liftTitle(now.name, weightKg, reps), target),
    unit: bodyOnly ? 'reps' : 'kg', reps, exerciseId, exerciseName: now.name,
  };
}

/** The goals a fresh account of the sample starts with: two running, three over. */
export function seedGoals(today: string): Goal[] {
  const ago = (n: number) => addDays(today, -n);
  const lift = (id: number, name: string, exerciseId: string, weightKg: number, createdDay: string): Goal => ({
    ...blank(id, 'lift', liftTitle(name, weightKg, 1), createdDay),
    exerciseId, exerciseName: name, weightKg, reps: 1, targetValue: weightKg,
  });
  const over = (g: Goal, status: 'achieved' | 'missed', endedDay: string, start: number, current: number): Goal => ({
    ...g, status, endedDay, startValue: start, current, percent: percentOf(start, current, g.targetValue),
    targetDate: endedDay, daysLeft: null, achieved: status === 'achieved',
    achievedDay: status === 'achieved' ? endedDay : null,
    achievedAt: status === 'achieved' ? `${endedDay}T12:00:00.000Z` : null,
  });

  const bench = lift(1, 'Bench press', BENCH, 100, ago(60));
  const points = [82, 84, 84, 86, 87, 89, 90, 91, 92, 94, 95, 96];
  // Week 6 of 8, four days into this one: five full weeks of 5 and 4 more.
  const started = ago(5 * 7 + 3);
  const trained = Array.from({ length: 39 }, (_, i) => i).filter((i) => i % 7 < 5);

  return [
    {
      ...bench, startValue: 82, current: 96, percent: 78, targetDate: addDays(today, 19), daysLeft: 19,
      forecast: { onTrack: true, expectedDay: addDays(today, 15), valueAtTarget: 101 },
      series: points.map((value, i) => ({ day: ago(Math.round(((11 - i) * 60) / 11)), value })),
    },
    {
      ...blank(2, 'consistency', 'Train 5 days a week', started),
      unit: 'days', perWeek: 5, weeks: 8, targetValue: 40, current: 29, percent: percentOf(0, 29, 40),
      thisWeek: { done: 4, of: 5, number: 6 }, targetDate: addDays(started, 55), daysLeft: diffDays(today, addDays(started, 55)),
      forecast: { onTrack: true, expectedDay: null, valueAtTarget: null },
      series: trained.map((i) => ({ day: addDays(started, i), value: 1 })),
    },
    over(lift(3, 'Bench press', BENCH, 80, ago(130)), 'achieved', ago(70), 70, 80),
    over(
      { ...blank(4, 'consistency', 'Train 3 days a week', ago(96)), unit: 'days', perWeek: 3, weeks: 8, targetValue: 24 },
      'achieved', ago(41), 0, 24,
    ),
    over(lift(5, 'Back squat', SQUAT, 120, ago(100)), 'missed', ago(12), 100, 112),
  ];
}

/** The signed-in login's list, made on first use so "today" is the day it is read. */
export const goalList = perAccount(() => seedGoals(localDay()));

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const eq = (got: unknown, want: unknown, what: string) => {
    if (got !== want) throw new Error(`sample goals: ${what}: expected ${want}, got ${got}`);
  };
  const today = '2026-12-28';
  const code = (input: NewGoal, current: number, active = 0) => {
    try {
      buildGoal(input, { current, name: 'Bench press' }, today, active);
      return 'ok';
    } catch (e) {
      return (e as { response: { data: { code: string } } }).response.data.code;
    }
  };
  const build = (input: NewGoal, current: number) => buildGoal(input, { current, name: 'Bench press' }, today);
  const lift = (weightKg: number, reps = 1, targetDate = '2027-02-01'): NewGoal =>
    ({ type: 'lift', exerciseId: 'b', weightKg, reps, targetDate });
  const weigh = (direction: 'up' | 'down' | 'hold', weightKg: number): NewGoal =>
    ({ type: 'bodyweight', direction, weightKg, targetDate: '2027-02-01' });

  const made = build(lift(100), 90);
  eq(made.title, 'Bench press 100 kg', 'one rep leaves out the count');
  eq(build(lift(100, 5), 90).title, 'Bench press 100 kg × 5', 'title with reps');
  eq(made.daysLeft, 35, 'days left across the new year');
  eq(made.percent, 0, 'a new goal starts empty');
  eq(build(lift(0, 12), 8).unit, 'reps', 'bodyweight lift counts reps');
  eq(code(lift(0, 12), 12), 'already_there', 'reps already done');
  eq(code(lift(100, 3), 110), 'already_there', 'max already covers it');
  eq(code(lift(100, 3), 109), 'ok', 'not quite there');
  eq(code(lift(100, 13), 90), 'goal_invalid', 'reps past 12');

  eq(build(weigh('up', 85), 80).direction, 'up', 'gaining');
  eq(build(weigh('down', 75), 80).title, 'Weigh 75 kg', 'losing');
  eq(build(weigh('hold', 80), 80).percent, 0, 'holding starts empty');
  eq(code(weigh('up', 80), 80), 'already_there', 'up, at the target');
  eq(code(weigh('down', 80), 79), 'already_there', 'down, below it');
  eq(percentOf(90, 85, 80), 50, 'fills going down');
  eq(percentOf(80, 85, 90), 50, 'fills going up');
  eq(percentOf(90, 93, 80), 0, 'the wrong way is 0');

  eq(code(lift(100, 1, today), 90), 'goal_date', 'today is too soon');
  eq(code(lift(100, 1, addDays(today, 1)), 90), 'ok', 'tomorrow is fine');
  eq(code(lift(100, 1, addDays(today, 1096)), 90), 'goal_date', 'too far');
  eq(code(lift(100, 1, '2027-02-30'), 90), 'goal_date', 'no such day');
  eq(code(lift(100, 1, '2027-13-01'), 90), 'goal_date', 'no such month');
  eq(code(lift(100, 1, '2028-02-29'), 90), 'ok', 'a leap day');
  eq(code(lift(100), 90, 9), 'ok', 'the 10th goal');
  eq(code(lift(100), 90, 10), 'goal_limit', 'the 11th goal');
  eq(code({ type: 'consistency', perWeek: 8, weeks: 4 }, 0), 'goal_invalid', 'eight days a week');

  const seed = seedGoals(today);
  eq(seed.filter((g) => g.status === 'active').length, 2, 'two running');
  eq(seed[1].series.length, seed[1].current, 'one point per training day');
  eq(seed[1].series.every((p) => p.day <= today), true, 'no training in the future');
  return 'sample goals ok';
};

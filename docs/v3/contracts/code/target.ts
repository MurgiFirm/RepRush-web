/**
 * "What do I lift to rank up?" One set, in numbers a gym can actually load.
 *
 * Why its own file: the answer has to be right three ways at once. It must
 * really clear the rank when it is saved, it must be loadable in kilograms *and*
 * in pounds (rounding kg and converting gives 181.9 lb, which nobody can load),
 * and it must work for lifts where the weight is the person.
 *
 * It starts from the exact best lift, not from the percentile on a `Rank`,
 * because that one is rounded to a tenth and can round up past a boundary,
 * which made the old target skip a division.
 */
import { REP_CAP, e1rm } from './e1rm';
import {
  ExerciseShape,
  Rank,
  ageFactor,
  bodyweightFraction,
  medianRatio,
  nextDivisionPercentile,
  percentileFor,
  rankFromPercentile,
  ratioForPercentile,
} from './standards';

export const KG_PER_LB = 0.45359237;

/** `weight` is in the unit of the key it sits under. 0 means the body alone. */
export interface Load {
  weight: number;
  reps: number;
}

export interface NextTarget {
  /** The rank this set earns. */
  rank: Rank;
  percentile: number;
  /** 0 to 1, how far through the current division. */
  progress: number;
  /** True when the weight is added to the person's own. */
  bodyweight: boolean;
  loads: { kg: Load; lb: Load };
  /** Same as `loads.kg`, null for the body alone. What screens built before v3 read. */
  weightKg: number | null;
  reps: number;
  /** Any set where `(offsetKg + kg) * factor * (1 + min(reps, 12) / 30) >= e1rmKg` ranks up. Lets a phone check offline. */
  need: { e1rmKg: number; offsetKg: number; factor: number };
}

export interface Lifter {
  bodyweightKg: number;
  sex: string | null;
  age: number | null;
}

/** The smallest jump a gym has for this kit at this weight. */
function stepOf(equipment: string, unit: 'kg' | 'lb', load: number): number {
  if (equipment === 'kettlebell') return unit === 'kg' ? 4 : 5;
  if (equipment === 'dumbbell' && load < (unit === 'kg' ? 10 : 20)) return unit === 'kg' ? 1 : 2.5;
  return unit === 'kg' ? 2.5 : 5;
}

/** How much of the logged weight, and of the person, reaches the muscle. */
const carry = (ex: ExerciseShape, bodyweightKg: number) =>
  ex.equipment === 'bodyweight'
    ? { offsetKg: bodyweightKg, factor: bodyweightFraction(ex.primary[0]) }
    : { offsetKg: 0, factor: 1 };

export function clears(need: NextTarget['need'], weightKg: number, reps: number): boolean {
  return e1rm((need.offsetKg + weightKg) * need.factor, reps) >= need.e1rmKg;
}

/** Percentile of a lift, exact. `estimated` is an e1RM as `carry` counts it. */
export const percentileOf = (ex: ExerciseShape, group: string | null, who: Lifter, estimated: number) =>
  percentileFor((estimated / who.bodyweightKg) * ageFactor(who.age), medianRatio(ex, who.sex, group));

/**
 * @param best the lift that earned the current rank
 * @returns null only for Olympian, where there is nothing above
 */
export function nextTarget(
  ex: ExerciseShape,
  group: string | null,
  who: Lifter,
  best: { weightKg: number; reps: number },
): NextTarget | null {
  const { offsetKg, factor } = carry(ex, who.bodyweightKg);
  const now = percentileOf(ex, group, who, e1rm((offsetKg + best.weightKg) * factor, best.reps));
  const target = nextDivisionPercentile(now);
  if (target === null) return null;

  // A hair past the line: the boundary itself can round down into the division they already hold.
  const goal = target + 1e-6;
  const e1rmKg = (ratioForPercentile(goal, medianRatio(ex, who.sex, group)) * who.bodyweightKg) / ageFactor(who.age);
  const need = { e1rmKg, offsetKg, factor };

  const usual = Math.max(1, Math.min(REP_CAP, Math.round(best.reps)));
  const load = (unit: 'kg' | 'lb'): Load => {
    const toKg = (w: number) => (unit === 'kg' ? w : Math.floor(w * KG_PER_LB * 100) / 100); // saved to 10 g
    const fewest = (w: number) => {
      for (let r = 1; r <= REP_CAP; r++) if (clears(need, toKg(w), r)) return r;
      return null;
    };
    // Your own weight first: more reps, until reps stop counting.
    if (ex.equipment === 'bodyweight' && !(best.weightKg > 0)) {
      const reps = fewest(0);
      if (reps) return { weight: 0, reps };
    }
    const exactKg = e1rmKg / factor / (1 + usual / 30) - offsetKg;
    const exact = Math.max(0, unit === 'kg' ? exactKg : exactKg / KG_PER_LB);
    let step = stepOf(ex.equipment, unit, exact);
    let weight = Math.max(step, Math.ceil(exact / step) * step);
    while (!fewest(weight)) weight += step = stepOf(ex.equipment, unit, weight); // rounding lb to kg can fall short
    return { weight, reps: fewest(weight) };
  };

  const loads = { kg: load('kg'), lb: load('lb') };
  let floor = 0;
  for (let edge = nextDivisionPercentile(0); edge !== null && edge <= now; edge = nextDivisionPercentile(edge)) floor = edge;
  return {
    rank: rankFromPercentile(goal),
    percentile: Math.round(target * 10) / 10,
    progress: Math.max(0, Math.min(1, (now - floor) / (target - floor))),
    bodyweight: ex.equipment === 'bodyweight',
    loads,
    weightKg: loads.kg.weight || null,
    reps: loads.kg.reps,
    need,
  };
}

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const fail = (m: string) => {
    throw new Error(`target: ${m}`);
  };
  const lifts: [ExerciseShape, string][] = [
    [{ id: 'Barbell_Bench_Press_-_Medium_Grip', primary: ['mid_chest'], equipment: 'barbell', mechanic: 'compound' }, 'chest'],
    [{ id: 'Side_Lateral_Raise', primary: ['side_delt'], equipment: 'dumbbell', mechanic: 'isolation' }, 'shoulders'],
    [{ id: 'Leg_Press', primary: ['quads'], equipment: 'machine', mechanic: 'compound' }, 'legs'],
    [{ id: 'kb', primary: ['glutes'], equipment: 'kettlebell', mechanic: 'compound' }, 'legs'],
    [{ id: 'Pullups', primary: ['lats'], equipment: 'bodyweight', mechanic: 'compound' }, 'back'],
    [{ id: 'Crunches', primary: ['abs'], equipment: 'bodyweight', mechanic: 'isolation' }, 'core'],
  ];
  // Climb every ladder from the bottom by doing exactly what the app says, in
  // both units. Each step must change the rank, or the promise was false.
  for (const [ex, group] of lifts)
    for (const sex of ['male', 'female', 'average'])
      for (const bodyweightKg of [48, 81.65, 130])
        for (const age of [null, 16, 58])
          for (const unit of ['kg', 'lb'] as const) {
            const who = { bodyweightKg, sex, age };
            let best = { weightKg: ex.equipment === 'bodyweight' ? 0 : 1, reps: 1 };
            const rankOf = (b: typeof best) => {
              const { offsetKg, factor } = carry(ex, bodyweightKg);
              return rankFromPercentile(percentileOf(ex, group, who, e1rm((offsetKg + b.weightKg) * factor, b.reps)));
            };
            let steps = 0;
            for (let next = nextTarget(ex, group, who, best); next; next = nextTarget(ex, group, who, best)) {
              const { weight, reps } = next.loads[unit];
              const lifted = { weightKg: unit === 'kg' ? weight : Math.round(weight * KG_PER_LB * 100) / 100, reps };
              const got = rankOf(lifted);
              const before = rankOf(best);
              const where = `${ex.id} ${sex} ${bodyweightKg}kg ${weight}${unit} x ${reps}`;
              if (got.tier === before.tier && got.division === before.division) fail(`${where} does not rank up`);
              if (reps > REP_CAP || reps < 1) fail(`${where}: reps out of range`);
              if (!clears(next.need, lifted.weightKg, lifted.reps)) fail(`${where}: the phone's check disagrees`);
              best = lifted;
              if (++steps > 40) fail(`${where}: never reaches the top`);
            }
            if (rankOf(best).tier !== 'olympian') fail(`${ex.id} ${sex} stopped at ${rankOf(best).tier}`);
          }
  return 'targets ok';
};

/**
 * Finding lifts by typed words, and the lifts that can stand in for one.
 *
 * Why apart from `lifts.ts`: both are rules with no React in them, so
 * `tools/checks/lift-match.mjs` can run them over the real catalogue.
 * Load-bearing: imports are relative, for that check.
 */
import { muscleLabel, type MuscleId } from '../muscles';

export interface Lift {
  id: string;
  name: string;
  primary: string[];
  secondary: string[];
  equipment: string;
  level: string;
  mechanic: 'compound' | 'isolation' | null;
  category: string;
  repMin: number;
  repMax: number;
  restSec: number;
  image: string | null;
  /** The person made it: it can be logged but never ranked. */
  own?: boolean;
}

export const EQUIPMENT_LABEL: Record<string, string> = {
  barbell: 'Barbell', dumbbell: 'Dumbbell', cable: 'Cable', machine: 'Machine',
  bodyweight: 'Bodyweight', kettlebell: 'Kettlebell', band: 'Band', plate: 'Plate',
};

/** Lower case, no accents, no hyphens: "Pull-Up" and "pullup" are one word. */
export const plain = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, '');

/** What people type, and what the catalogue may call it. */
const SHORT: Record<string, string[]> = {
  db: ['dumbbell'],
  bb: ['barbell'],
  ohp: ['overhead press', 'military press', 'shoulder press'],
  rdl: ['romanian deadlift'],
};

/**
 * The lifts where every typed word appears in the name, a main muscle or the
 * equipment, in any order. Names starting with the words come first, then names
 * holding them, then the rest; each group keeps the order it came in.
 */
export function findLifts<T extends Lift>(list: T[], words: string): T[] {
  const typed = plain(words).split(/\s+/).filter(Boolean);
  if (!typed.length) return list;
  const wanted = typed.map((w) => SHORT[w] ?? [w]);
  const phrase = wanted.map((w) => w[0]).join(' ');
  const starts: T[] = [];
  const holds: T[] = [];
  const rest: T[] = [];
  for (const lift of list) {
    const name = plain(lift.name);
    const all = plain(`${lift.name} ${lift.primary.map((m) => muscleLabel(m as MuscleId)).join(' ')} ${EQUIPMENT_LABEL[lift.equipment] ?? lift.equipment}`);
    if (!wanted.every((forms) => forms.some((f) => f.split(' ').every((part) => all.includes(part))))) continue;
    (name.startsWith(phrase) ? starts : name.includes(phrase) ? holds : rest).push(lift);
  }
  return [...starts, ...holds, ...rest];
}

/** As the server rules them out (`backend/src/workouts/generator.ts`). */
const SORE: Record<string, string[]> = {
  back: ['lower_back', 'lats', 'upper_back', 'glutes', 'hamstrings'],
  knees: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors'],
  shoulders: ['front_delt', 'side_delt', 'rear_delt', 'upper_chest', 'mid_chest', 'lower_chest'],
  wrists: ['forearms', 'biceps', 'triceps'],
};
const FREE_WEIGHT = new Set(['barbell', 'dumbbell', 'kettlebell', 'plate']);
const NOT_LIFTING = new Set(['stretching', 'cardio']);

export type MatchRules = {
  /** What the person can reach. Empty means everything. */
  equipment?: string[];
  limits?: string[];
  /** Ids with a rank: they win a tie. */
  ranked?: Set<string>;
};

/** The lifts that train the same first muscle, best first: 20 at most, scored out of 100. */
export function matches<T extends Lift>(lift: Lift, list: T[], rules: MatchRules = {}): { lift: T; score: number }[] {
  const have = rules.equipment?.length ? new Set(rules.equipment) : null;
  const sore = new Set((rules.limits ?? []).flatMap((l) => SORE[l] ?? []));
  const muscle = lift.primary[0];
  const out: { lift: T; score: number }[] = [];
  for (const other of list) {
    if (other.id === lift.id || !muscle || other.primary[0] !== muscle) continue;
    if (have && !have.has(other.equipment)) continue;
    if (NOT_LIFTING.has(other.category) && !NOT_LIFTING.has(lift.category)) continue;
    if (sore.has(muscle) && (other.level === 'expert' || (other.mechanic === 'compound' && FREE_WEIGHT.has(other.equipment)))) continue;
    const helpers = new Set([...lift.secondary, ...other.secondary]);
    const shared = lift.secondary.filter((m) => other.secondary.includes(m)).length;
    const score = Math.round(
      55 + 25 * (helpers.size ? shared / helpers.size : 1)
      + (other.mechanic === lift.mechanic ? 12 : 0)
      + (other.repMin <= lift.repMax && lift.repMin <= other.repMax ? 8 : 0),
    );
    out.push({ lift: other, score });
  }
  const rank = (l: Lift) => (rules.ranked?.has(l.id) ? 1 : 0);
  return out.sort((a, b) => b.score - a.score || rank(b.lift) - rank(a.lift) || a.lift.name.localeCompare(b.lift.name)).slice(0, 20);
}

// ── self-check, over the real catalogue ───────────────────────────
export const __selfcheck = (catalog: Lift[]) => {
  const ok = (yes: boolean, what: string) => {
    if (!yes) throw new Error(`lift-match: ${what}`);
  };
  const db = findLifts(catalog, 'db press');
  ok(db.length > 0 && db.every((l) => l.equipment === 'dumbbell' || plain(l.name).includes('dumbbell')), '"db press" is dumbbell presses');
  ok(findLifts(catalog, 'ohp').length > 0, '"ohp" finds something');
  ok(findLifts(catalog, 'PRESS bench')[0] !== undefined, 'any order, any case');
  ok(findLifts(catalog, 'pull up').some((l) => /pull-?up/i.test(l.name)), 'a hyphen is not a difference');
  ok(findLifts(catalog, 'zzzz').length === 0, 'no hit');
  ok(findLifts(catalog, 'barbell squat')[0].name.toLowerCase().startsWith('barbell squat'), 'the name that starts so comes first');

  const squat = catalog.find((l) => l.id === 'Barbell_Squat')!;
  const near = matches(squat, catalog);
  ok(near.length > 0 && near.length <= 20, 'some, 20 at most');
  ok(near[0].lift.primary[0] === 'quads' && near[0].lift.id !== squat.id, 'same muscle, not itself');
  ok(near.every((m) => m.score >= 55 && m.score <= 100), 'scored out of 100');
  ok(matches(squat, catalog, { equipment: ['bodyweight'] }).every((m) => m.lift.equipment === 'bodyweight'), 'only what they have');
  ok(matches(squat, catalog, { limits: ['knees'] }).every((m) => !(m.lift.mechanic === 'compound' && FREE_WEIGHT.has(m.lift.equipment))), 'sore knees');
  return 'lift-match ok';
};

/**
 * Makes today's `GET /ranks/*` answers look like the v3 contract.
 *
 * Why its own file: one pure function per answer, so what the server does not
 * send yet is in one place and runs in a check without a browser. Each line
 * here goes when the server starts sending that field (`contracts/strength.md` 5 and 8).
 * Imports are relative so `tools/checks/strength-answers.mjs` can load it.
 */
import { nextRank, type Rank } from '../ranks';
import type { ExerciseRank, League, LeagueRow, LiftDetail, Me, Need, NextTarget, RankCheck, RankOverview } from './ranks';

const KG_PER_LB = 0.45359237; // as in `lib/units.ts`, which drags React in

/** Rounded up to the next plate step. The nudge stops 61.235 kg, stored for 135 lb, or float dust adding a plate. */
const roundUp = (n: number, step: number) => Math.ceil(n / step - 1e-3) * step;

const needsOf = (me: Me): Need[] => [
  ...(me?.sex ? [] : (['sex'] as const)),
  ...(me?.weightKg ? [] : (['bodyweight'] as const)),
];

/** `next` as the server sends it today: `progress` is 0 to 1 and there are no loads. */
export type RawNext = Pick<NextTarget, 'rank' | 'percentile' | 'progress' | 'weightKg' | 'reps'>;
export type RawExercise = Omit<ExerciseRank, 'next' | 'drop'> & { next: RawNext | null };

function fillNext(n: RawNext | null): NextTarget | null {
  if (!n) return null;
  const kg = n.weightKg ?? 0;
  return {
    ...n,
    progress: Math.round(n.progress * 100),
    bodyweight: n.weightKg === null,
    // SAMPLE: loads from the server
    loads: { kg: { weight: kg, reps: n.reps }, lb: { weight: roundUp(kg / KG_PER_LB, 5), reps: n.reps } },
  };
}

// SAMPLE: drop in GET /ranks/me and GET /ranks/exercise/:id
const fillExercise = (e: RawExercise): ExerciseRank => ({ ...e, next: fillNext(e.next), drop: null });

export type RawOverview = Omit<RankOverview, 'needs' | 'waitingLifts' | 'bodyrank' | 'muscles' | 'exercises'> & {
  bodyrank: Omit<RankOverview['bodyrank'], 'drop'>;
  muscles: Omit<RankOverview['muscles'][number], 'drop'>[];
  exercises: RawExercise[];
};

export function fillOverview(raw: RawOverview, me: Me): RankOverview {
  return {
    ...raw,
    needs: needsOf(me),
    waitingLifts: 0, // SAMPLE: waitingLifts in GET /ranks/me
    bodyrank: { ...raw.bodyrank, drop: null },
    muscles: raw.muscles.map((m) => ({ ...m, drop: null })),
    exercises: raw.exercises.map(fillExercise),
  };
}

export type RawLift = Pick<LiftDetail, 'exercise' | 'history'> & { rank: RawExercise | null; next: RawNext | null };

export function fillLift(raw: RawLift, me: Me): LiftDetail {
  const needs = needsOf(me);
  const rank = raw.rank && fillExercise(raw.rank);
  const next = fillNext(raw.next);
  const nextState = needs.length ? 'needs' : !rank || rank.rank.tier === 'unranked' ? 'unranked' : next ? 'climbing' : 'top';
  return { exercise: raw.exercise, history: raw.history, rank, next, needs, nextState };
}

export type RawLeague = Pick<League, 'promoteTop' | 'demoteBottom' | 'division'> & {
  season: League['season'];
  rows: Omit<LeagueRow, 'position'>[];
};

export function fillLeague(raw: RawLeague): League {
  return {
    ...raw,
    league: { index: 1, name: 'Iron', up: 'Steel', down: 'Copper' }, // SAMPLE: league in GET /ranks/leagues
    endsAt: raw.season.endsAt,
    rows: raw.rows.map((r, i) => ({ ...r, position: i + 1 })),
  };
}

/** `POST /ranks/calculate` today answers `rank` and `e1rm`; `next` is worked out here. */
export function fillCheck(raw: { rank: Rank; e1rm: number }, lifted: { weightKg: number; reps: number }): RankCheck {
  const rank = nextRank(raw.rank);
  if (!rank) return { ...raw, next: null };
  const { weightKg, reps } = lifted;
  const more = weightKg > 0 ? reps : reps + 2;
  const load = (w: number, step: number) => ({ weight: roundUp(w * 1.04, step), reps: more });
  return {
    ...raw,
    // SAMPLE: next in POST /ranks/calculate
    next: { rank, loads: { kg: load(weightKg, 2.5), lb: load(weightKg / KG_PER_LB, 5) }, bodyweight: !(weightKg > 0) },
  };
}

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const eq = (got: unknown, want: unknown, what: string) => {
    if (JSON.stringify(got) !== JSON.stringify(want))
      throw new Error(`ranks-fill: ${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
  };
  const r = (tier: Rank['tier'], division: Rank['division'] = 1): Rank => ({ tier, division, lp: 0, percentile: 50 });
  const me = { sex: 'male', weightKg: 80 };
  const next = (weightKg: number | null): RawNext => ({ rank: r('gold', 2), percentile: 51.7, progress: 0.426, weightKg, reps: 5 });
  const lift = (rank: RawExercise['rank'] | null, n: RawNext | null, who: Me = me) =>
    fillLift({ exercise: {} as LiftDetail['exercise'], history: [], rank: rank && ({ rank, next: n } as RawExercise), next: n }, who);

  eq(needsOf({ sex: null, weightKg: 80 }), ['sex'], 'no sex');
  eq(needsOf({ sex: 'average', weightKg: 0 }), ['bodyweight'], 'weight 0');
  eq(needsOf(null), ['sex', 'bodyweight'], 'nobody yet');

  eq(lift(r('gold'), next(100), {}).nextState, 'needs', 'needs comes first');
  eq(lift(null, next(20)).nextState, 'unranked', 'never lifted');
  eq(lift(r('gold'), next(100)).nextState, 'climbing', 'on the way');
  eq(lift(r('olympian'), null).nextState, 'top', 'top of the ladder');

  const barbell = lift(r('gold'), next(100)).next!;
  eq(barbell.progress, 43, 'progress is 0 to 100');
  eq(barbell.loads, { kg: { weight: 100, reps: 5 }, lb: { weight: 225, reps: 5 } }, 'lb rounds up to a plate');
  eq(barbell.bodyweight, false, 'a barbell lift');
  const pullup = lift(r('gold'), next(null)).next!;
  eq([pullup.bodyweight, pullup.loads.kg.weight, pullup.loads.lb.weight], [true, 0, 0], 'bodyweight lift');

  const league = fillLeague({
    season: { week: '2026-W32', endsAt: 'x' }, division: { index: 0, size: 2 }, promoteTop: 0, demoteBottom: 0,
    rows: [{}, {}] as RawLeague['rows'],
  });
  eq([league.endsAt, league.rows.map((x) => x.position)], ['x', [1, 2]], 'positions start at 1');

  const checked = fillCheck({ rank: r('gold'), e1rm: 116.7 }, { weightKg: 100, reps: 5 }).next!;
  eq([checked.rank.division, checked.loads], [2, { kg: { weight: 105, reps: 5 }, lb: { weight: 230, reps: 5 } }], '4% more');
  const body = fillCheck({ rank: r('gold'), e1rm: 90 }, { weightKg: 0, reps: 8 }).next!;
  eq([body.bodyweight, body.loads.kg, body.loads.lb], [true, { weight: 0, reps: 10 }, { weight: 0, reps: 10 }], 'two more reps');
  eq(fillCheck({ rank: r('olympian'), e1rm: 300 }, { weightKg: 250, reps: 1 }).next, null, 'nothing above the top');
  return 'ranks-fill ok';
};

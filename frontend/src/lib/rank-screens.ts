/**
 * What the Ranks screens work out from a rank answer: the order of a list, the
 * line Rep says, the best set of a lift.
 *
 * Why apart from the screens: each is a rule that is easy to get subtly wrong,
 * and `tools/checks/rank-screens.mjs` runs them without a browser.
 * Load-bearing: imports are relative, so that check can load this file.
 */
import { MUSCLE_BY_ID, muscleLabel, type MuscleId } from './muscles';
import { TIERS, rankValue, type Rank } from './ranks';

const DAY = 86_400_000;

/** "Front delts" for the three delts, else the muscle's own name. */
export const muscleName = (id: string): string => (id.endsWith('_delt') ? `${muscleLabel(id as MuscleId)}s` : muscleLabel(id as MuscleId));

export const muscleSide = (id: string): 'front' | 'back' => (MUSCLE_BY_ID[id as MuscleId]?.view === 'front' ? 'front' : 'back');

type Ranked = { rank: Rank };

export const bestFirst = <T extends Ranked>(items: T[]): T[] => [...items].sort((a, b) => rankValue(b.rank) - rankValue(a.rank));

/** Ranked muscles from the weakest, then the untrained ones. */
export const weakestFirst = <T extends Ranked>(muscles: T[]): T[] => {
  const ranked = muscles.filter((m) => rankValue(m.rank) > 0);
  return [...ranked.sort((a, b) => rankValue(a.rank) - rankValue(b.rank)), ...muscles.filter((m) => rankValue(m.rank) === 0)];
};

/** Rep on the weakest muscle, when it is a whole tier or more under the Bodyrank. */
export function weakLine(bodyrank: Rank, muscles: (Ranked & { muscleId: string })[]): string {
  const weakest = weakestFirst(muscles)[0];
  if (!weakest || rankValue(weakest.rank) === 0 || TIERS.indexOf(weakest.rank.tier) >= TIERS.indexOf(bodyrank.tier)) {
    return 'Nothing’s lagging. Keep it that way.';
  }
  const name = muscleName(weakest.muscleId).toLowerCase();
  return `Your ${name} ${name.endsWith('s') ? 'are' : 'is'} holding you back. Someone had to say it.`;
}

/** Still being placed: the rank shown is a guess. */
export const placing = (b: { predicted: boolean; placements: { done: number; required: number } }): boolean =>
  b.predicted || b.placements.done < b.placements.required;

/** Whole days since `at`, never below 0. */
export const daysSince = (at: string | null, now = Date.now()): number =>
  at ? Math.max(0, Math.floor((now - Date.parse(at)) / DAY)) : 0;

/** A muscle's rank counts a lift only when it is the lift's first muscle (as the server does). */
export const liftsFor = <T extends Ranked & { primaryMuscle: string }>(muscleId: string, lifts: T[]): T[] =>
  bestFirst(lifts.filter((l) => l.primaryMuscle === muscleId));

/** Up to two lifts for a muscle that are not ranked yet: compound first, then beginner first. */
export function moreLifts<T extends { id: string; name: string; primary: string[]; mechanic: string | null; level: string }>(
  muscleId: string, catalog: T[], done: { exerciseId: string }[],
): T[] {
  const have = new Set(done.map((d) => d.exerciseId));
  const level = (l: string) => ['beginner', 'intermediate', 'expert'].indexOf(l);
  return catalog
    .filter((e) => e.primary[0] === muscleId && !have.has(e.id))
    .sort((a, b) =>
      Number(b.mechanic === 'compound') - Number(a.mechanic === 'compound') || level(a.level) - level(b.level) || a.name.localeCompare(b.name))
    .slice(0, 2);
}

type Entry = { at: string; e1rm: number };

/** The highest estimated max; on a tie, the first. */
export const bestSet = <T extends Entry>(history: T[]): T | null =>
  history.reduce<T | null>((best, h) => (!best || h.e1rm > best.e1rm ? h : best), null);

/** The best estimated max of each local day, oldest first, `most` at the end of the list. */
export function dayBests<T extends Entry>(history: T[], most = 60): T[] {
  const days = new Map<string, T>();
  for (const h of history) {
    const key = new Date(h.at).toDateString();
    const best = days.get(key);
    if (!best || h.e1rm > best.e1rm) days.set(key, h);
  }
  return Array.from(days.values()).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-most);
}

export type RankTab = 'you' | 'body' | 'league' | 'lifts' | 'stats' | 'calc';

/** `?tab=` as it arrives, old names included. */
export function rankTab(param: string | null): RankTab {
  const old: Record<string, RankTab> = { rank: 'you', leagues: 'league', gallery: 'lifts', analysis: 'stats' };
  const tabs: RankTab[] = ['you', 'body', 'league', 'lifts', 'stats', 'calc'];
  return old[param ?? ''] ?? tabs.find((t) => t === param) ?? 'you';
}

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const eq = (got: unknown, want: unknown, what: string) => {
    if (JSON.stringify(got) !== JSON.stringify(want))
      throw new Error(`rank-screens: ${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
  };
  const r = (tier: Rank['tier'], division: Rank['division'] = 1): Rank => ({ tier, division, lp: 0, percentile: 0 });
  const m = (muscleId: string, rank: Rank) => ({ muscleId, rank });
  const muscles = [m('quads', r('gold')), m('neck', r('unranked')), m('calves', r('bronze', 2)), m('rear_delt', r('bronze', 3))];

  eq(weakestFirst(muscles).map((x) => x.muscleId), ['calves', 'rear_delt', 'quads', 'neck'], 'weakest first, untrained last');
  eq(weakLine(r('gold'), muscles), 'Your calves are holding you back. Someone had to say it.', 'plural');
  eq(weakLine(r('gold'), [m('rear_delt', r('silver'))]), 'Your rear delts are holding you back. Someone had to say it.', 'delts');
  eq(weakLine(r('gold'), [m('neck', r('silver'))]), 'Your neck is holding you back. Someone had to say it.', 'singular');
  eq(weakLine(r('gold', 3), [m('neck', r('gold'))]), 'Nothing’s lagging. Keep it that way.', 'same tier is not lagging');
  eq(weakLine(r('gold'), [m('neck', r('unranked'))]), 'Nothing’s lagging. Keep it that way.', 'untrained is not lagging');
  eq([muscleName('side_delt'), muscleName('upper_back'), muscleSide('calves'), muscleSide('biceps')], ['Side Delts', 'Upper Back', 'back', 'front'], 'names and sides');

  eq(placing({ predicted: false, placements: { done: 10, required: 10 } }), false, 'placed');
  eq(placing({ predicted: false, placements: { done: 9, required: 10 } }), true, 'one short');
  eq(daysSince('2026-01-01T00:00:00Z', Date.parse('2026-02-04T12:00:00Z')), 34, 'days');
  eq(daysSince(null), 0, 'never');

  const lift = (exerciseId: string, primaryMuscle: string, rank: Rank) => ({ exerciseId, primaryMuscle, rank });
  eq(liftsFor('calves', [lift('a', 'calves', r('bronze')), lift('b', 'quads', r('gold')), lift('c', 'calves', r('silver'))]).map((x) => x.exerciseId),
    ['c', 'a'], 'first muscle only, best first');
  const ex = (id: string, primary: string[], mechanic: string | null, level: string) => ({ id, name: id, primary, mechanic, level });
  eq(moreLifts('calves', [ex('iso', ['calves'], 'isolation', 'beginner'), ex('hard', ['calves'], 'compound', 'expert'),
    ex('easy', ['calves'], 'compound', 'beginner'), ex('done', ['calves'], 'compound', 'beginner'), ex('other', ['quads', 'calves'], 'compound', 'beginner')],
    [{ exerciseId: 'done' }]).map((x) => x.id), ['easy', 'hard'], 'compound, then beginner, two at most');

  const h = (at: string, e1rm: number) => ({ at, e1rm });
  const history = [h('2026-03-02T10:00:00', 100), h('2026-03-01T10:00:00', 90), h('2026-03-02T11:00:00', 110), h('2026-03-03T10:00:00', 110)];
  eq(bestSet(history)?.at, '2026-03-02T11:00:00', 'a tie keeps the first');
  eq(bestSet([]), null, 'no sets');
  eq(dayBests(history).map((x) => x.e1rm), [90, 110, 110], 'one per day, oldest first');
  eq(dayBests(history, 2).map((x) => x.e1rm), [110, 110], 'the latest ones');

  eq(['rank', 'leagues', 'gallery', 'analysis', 'body', 'calc', 'nonsense', null].map(rankTab),
    ['you', 'league', 'lifts', 'stats', 'body', 'calc', 'you', 'you'], 'old tab names');
  return 'rank-screens ok';
};

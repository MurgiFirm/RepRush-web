/**
 * What the Ranks screens work out from a rank answer: the order of a list, the
 * line Rep says, the best set of a lift.
 *
 * Why apart from the screens: each is a rule that is easy to get subtly wrong,
 * and `tools/checks/rank-screens.mjs` runs them without a browser.
 * Load-bearing: imports are relative, so that check can load this file.
 */
import { MUSCLE_BY_ID, muscleLabel, type MuscleId } from './muscles';
import { TIERS, rankValue, type Rank, type Tier } from './ranks';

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

// ── the league ────────────────────────────────────────────────────
type Place = { userId: number | null; name: string; weeklyLp: number; you: boolean };

/** Past this many rows the middle of the table is folded away. */
export const FOLD_OVER = 15;

export type LeagueItem = { row: number } | { mark: 'up' | 'line' | 'down' | 'gap'; key: string };

/**
 * The table from top to bottom: row numbers (from 0), the zone lines, and a gap
 * where rows are folded away. Folded it keeps the first five, three either side
 * of `you` and the last five.
 */
export function leagueItems(count: number, you: number, promoteTop: number, demoteBottom: number, all: boolean): LeagueItem[] {
  const fold = !all && count > FOLD_OVER;
  const demoteFrom = count - demoteBottom;
  const out: LeagueItem[] = promoteTop > 0 ? [{ mark: 'up', key: 'up' }] : [];
  let last = -1;
  for (let i = 0; i < count; i++) {
    if (fold && !(i < 5 || i >= count - 5 || (you >= 0 && Math.abs(i - you) <= 3))) continue;
    if (i > last + 1) out.push({ mark: 'gap', key: `gap-${i}` });
    if (promoteTop > 0 && last < promoteTop && i >= promoteTop) out.push({ mark: 'line', key: 'safe' });
    if (demoteBottom > 0 && last < demoteFrom && i >= demoteFrom) out.push({ mark: 'down', key: 'down' });
    out.push({ row: i });
    last = i;
  }
  return out;
}

/** Rep's one line about where you stand. `rows` are in the server's order. */
export function leagueLine(rows: Place[], demoteBottom: number, timeLeft: string): string {
  const at = rows.findIndex((r) => r.you);
  const mine = rows[at];
  if (!mine) return `Still ${timeLeft} to climb.`;
  if (rows.length === 1) return 'You’re early. More lifters join every week.';
  if (mine.weeklyLp <= 0) return 'Zero LP so far. One workout fixes that.';
  if (at === 0) return 'First. Don’t look down.';
  const above = rows[at - 1];
  const gap = Math.max(1, above.weeklyLp - mine.weeklyLp);
  if (gap <= 30) {
    const who = above.userId === null ? 'the next lifter' : above.name.trim().split(/\s+/)[0];
    return `${gap} LP behind ${who}. ${gap > 15 ? 'That’s two good sets.' : 'That’s one good set of rows.'}`;
  }
  const safe = rows.length - demoteBottom - 1;
  if (demoteBottom > 0 && at > safe && safe >= 0) {
    return `${Math.max(1, rows[safe].weeklyLp - mine.weeklyLp + 1)} LP gets you out of the drop. Go.`;
  }
  return `Still ${timeLeft} to climb.`;
}

// ── stats ─────────────────────────────────────────────────────────
/** The lifts nearest their next rank, the nearest first. Lifts at the top have none. */
export const closest = <T extends Ranked & { next: { progress: number } | null }>(lifts: T[], most = 3): T[] =>
  lifts
    .filter((l) => l.next && rankValue(l.rank) > 0)
    .sort((a, b) => b.next!.progress - a.next!.progress)
    .slice(0, most);

/** How many lifts sit in each tier, the highest first. Empty tiers are left out. */
export function spread(lifts: Ranked[]): { tier: Tier; count: number }[] {
  return TIERS.filter((t) => t !== 'unranked')
    .map((tier) => ({ tier, count: lifts.filter((l) => l.rank.tier === tier).length }))
    .filter((s) => s.count > 0)
    .reverse();
}

/** This week's rank-ups by day. The week starts on `firstDay` (0 is Sunday). */
export function weekCounts(times: string[], firstDay: number, now = new Date()) {
  const column = (d: Date) => (d.getDay() - firstDay + 7) % 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - column(now));
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const t of times) {
    const d = new Date(t);
    if (d >= start) counts[column(d)]++;
  }
  const letters = 'SMTWTFS';
  return {
    days: counts.map((value, i) => ({ value, letter: letters[(firstDay + i) % 7] })),
    today: column(now),
    total: counts.reduce((a, b) => a + b, 0),
  };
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
  const items = (n: number, you: number, up: number, down: number, all = false) =>
    leagueItems(n, you, up, down, all).map((i) => ('row' in i ? i.row + 1 : i.mark)).join(' ');
  eq(items(8, 0, 2, 2), 'up 1 2 line 3 4 5 6 down 7 8', 'eight');
  eq(items(2, 0, 0, 0), '1 2', 'two people, no zones');
  eq(items(30, 16, 5, 5), 'up 1 2 3 4 5 gap line 14 15 16 17 18 19 20 gap down 26 27 28 29 30', 'folded');
  eq(items(30, 16, 5, 5, true).split(' ').length, 33, 'unfolded');

  const p = (weeklyLp: number, you = false, userId: number | null = 1, name = 'Yuki Sato') => ({ weeklyLp, you, userId, name });
  eq(leagueLine([p(0, true)], 0, '2 d'), 'You’re early. More lifters join every week.', 'alone');
  eq(leagueLine([p(9), p(0, true)], 0, '2 d'), 'Zero LP so far. One workout fixes that.', 'nothing yet');
  eq(leagueLine([p(9, true), p(1)], 0, '2 d'), 'First. Don’t look down.', 'first');
  eq(leagueLine([p(51), p(40, true)], 0, '2 d'), '11 LP behind Yuki. That’s one good set of rows.', 'close');
  eq(leagueLine([p(60, false, null, 'Private lifter'), p(40, true)], 0, '2 d'), '20 LP behind the next lifter. That’s two good sets.', 'masked');
  eq(leagueLine([p(900), p(200), p(100, true), p(5)], 2, '2 d'), '101 LP gets you out of the drop. Go.', 'drop zone');
  eq(leagueLine([p(900), p(100, true), p(5)], 1, '2 d 14 h'), 'Still 2 d 14 h to climb.', 'far behind and safe');

  const up = (tier: Rank['tier'], progress: number | null) => ({ rank: r(tier), next: progress === null ? null : { progress } });
  eq(closest([up('gold', 10), up('olympian', null), up('gold', 90), up('unranked', 99), up('gold', 50), up('gold', 20)]).map((x) => x.next!.progress),
    [90, 50, 20], 'closest three');
  eq(spread([up('gold', 1), up('bronze', 1), up('gold', 1), up('unranked', 1)]), [{ tier: 'gold', count: 2 }, { tier: 'bronze', count: 1 }], 'spread');

  // 4 March 2026 is a Wednesday.
  const week = weekCounts(['2026-03-02T09:00:00', '2026-03-04T09:00:00', '2026-03-01T09:00:00'], 1, new Date('2026-03-04T12:00:00'));
  eq([week.days.map((d) => d.value), week.days[0].letter, week.today, week.total], [[1, 0, 1, 0, 0, 0, 0], 'M', 2, 2], 'week from Monday');
  eq(weekCounts(['2026-03-01T09:00:00'], 0, new Date('2026-03-04T12:00:00')).days[0], { value: 1, letter: 'S' }, 'week from Sunday');
  return 'rank-screens ok';
};

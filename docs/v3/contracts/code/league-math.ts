/**
 * Who moves up and who drops, as arithmetic.
 *
 * Kept apart from the service so a result can be checked without a database:
 * these numbers move people between leagues, and a wrong one cannot be taken back.
 */
import { addDays, dayKey, isoWeek, startOfDay, weekStart } from '../common/day';

/** Lowest first. Nobody drops out of the first or climbs out of the last. */
export const LEAGUES = ['Copper', 'Iron', 'Steel', 'Chrome', 'Tungsten'] as const;

const GROUP_SIZE = 30;
/** A last group smaller than this joins the one before it. */
const GROUP_LEAST = 10;
const MOST_MOVES = 5;

export type Movement = 'up' | 'down' | 'stay';

/**
 * The league week. One clock for everybody, because everybody has to agree on
 * when it ends: Monday 00:00 UTC. Quests use the person's own Monday instead.
 */
export function leagueWeek(now: Date): { week: string; startsAt: Date; endsAt: Date } {
  const monday = weekStart(dayKey(now, 'UTC'));
  return { week: isoWeek(monday), startsAt: startOfDay(monday, 'UTC'), endsAt: startOfDay(addDays(monday, 7), 'UTC') };
}

/** How many move each way. A third at most, so the two zones never meet and a group of one or two moves nobody. */
export const zoneOfSize = (size: number) => Math.min(MOST_MOVES, Math.floor(size / 3));

export interface Entrant {
  userId: number;
  lp: number;
  /** When they earned their last LP of the week, ms. Null with none. */
  reachedAt: number | null;
}

/** Most LP first. Level on LP: whoever got there first. Still level: the older account. The same answer every time. */
export const byPlace = (a: Entrant, b: Entrant) =>
  b.lp - a.lp || (a.reachedAt ?? Infinity) - (b.reachedAt ?? Infinity) || a.userId - b.userId;
// Infinity - Infinity is NaN, which `||` skips, so two people with no LP fall through to the id.

/** FNV-1a. Only needs to spread ids around; the week in the key gives new rivals every Monday. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Split one league into groups of about thirty.
 *
 * Accounts made during the week go last, so they join the last group and do not
 * reshuffle anybody else.
 * ponytail: when a tenth newcomer splits the last group in two, that group does
 * change mid-week. Store the group on Monday if a league ever passes 40 people.
 */
export function groupsOf<T extends { userId: number; isNew: boolean }>(people: T[], week: string): T[][] {
  const key = (p: T) => (p.isNew ? 2 ** 32 + p.userId : hash(`${week}:${p.userId}`));
  const sorted = [...people].sort((a, b) => key(a) - key(b) || a.userId - b.userId);
  const groups: T[][] = [];
  for (let i = 0; i < sorted.length; i += GROUP_SIZE) groups.push(sorted.slice(i, i + GROUP_SIZE));
  if (groups.length > 1 && groups[groups.length - 1].length < GROUP_LEAST) groups[groups.length - 2].push(...groups.pop());
  return groups;
}

export interface Placed extends Entrant {
  position: number;
  size: number;
  movement: Movement;
}

/** Final places for one group in league `league` (an index into LEAGUES). */
export function place(group: Entrant[], league: number): Placed[] {
  const zone = zoneOfSize(group.length);
  return [...group].sort(byPlace).map((e, i) => ({
    ...e,
    position: i + 1,
    size: group.length,
    movement:
      i < zone && e.lp > 0 && league < LEAGUES.length - 1 ? 'up' : i >= group.length - zone && league > 0 ? 'down' : 'stay',
  }));
}

export const leagueAfter = (league: number, movement: Movement) =>
  league + (movement === 'up' ? 1 : movement === 'down' ? -1 : 0);

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const ok = (cond: boolean, msg: string) => {
    if (!cond) throw new Error(`leagues: ${msg}`);
  };
  const group = (...lp: number[]): Entrant[] => lp.map((n, i) => ({ userId: i + 1, lp: n, reachedAt: n ? 1000 - i : null }));
  const moves = (g: Entrant[], league: number) => place(g, league).map((p) => p.movement[0]).join('');

  ok([1, 2, 3, 9, 14, 15, 30, 39].map(zoneOfSize).join() === '0,0,1,3,4,5,5,5', 'zones shrink with the group');
  ok(moves(group(50, 40, 30, 20, 10, 5), 1) === 'uussdd', 'two up, two down in a group of six');
  ok(moves(group(50, 40, 30), 0) === 'uss', 'nobody drops from Copper');
  ok(moves(group(50, 40, 30), LEAGUES.length - 1) === 'ssd', 'nobody climbs from the top');
  ok(moves(group(0, 0, 0), 1) === 'ssd', 'no LP, no promotion');
  ok(moves(group(50), 1) === 's' && moves(group(50, 1), 1) === 'ss', 'one or two people move nobody');

  // Ties: the same order whatever order they arrive in.
  const tied: Entrant[] = [
    { userId: 9, lp: 40, reachedAt: 500 },
    { userId: 3, lp: 40, reachedAt: 900 },
    { userId: 7, lp: 0, reachedAt: null },
    { userId: 2, lp: 0, reachedAt: null },
    { userId: 5, lp: 40, reachedAt: 500 },
  ];
  const order = (g: Entrant[]) => place(g, 1).map((p) => p.userId).join();
  ok(order(tied) === '5,9,3,2,7' && order([...tied].reverse()) === '5,9,3,2,7', 'ties break the same way each time');

  // Groups: everyone once, stable, no tiny last group, newcomers disturb nobody.
  const people = (n: number, fresh = 0) => Array.from({ length: n + fresh }, (_, i) => ({ userId: i + 1, isNew: i >= n }));
  const ids = (g: { userId: number }[][]) => g.map((x) => x.map((p) => p.userId).join());
  ok(groupsOf(people(95), '2026-W32').map((g) => g.length).join() === '30,30,35', 'a last group of five joins the one before');
  ok(new Set(groupsOf(people(95), '2026-W32').flat().map((p) => p.userId)).size === 95, 'everyone is in exactly one');
  ok(ids(groupsOf(people(75, 3), '2026-W32')).slice(0, 2).join('|') === ids(groupsOf(people(75), '2026-W32')).slice(0, 2).join('|'), 'newcomers join the last group');
  ok(ids(groupsOf(people(60), '2026-W32')).join('|') !== ids(groupsOf(people(60), '2026-W33')).join('|'), 'new rivals each week');

  const w = leagueWeek(new Date('2026-08-09T23:59:59Z'));
  ok(w.week === '2026-W32' && w.startsAt.toISOString() === '2026-08-03T00:00:00.000Z', 'Sunday night is still this week');
  ok(leagueWeek(w.endsAt).week === '2026-W33', 'and the end is the first moment of the next');
  return 'leagues ok';
};

/**
 * The last 20 lifts checked in the rank calculator, kept on this phone for this
 * account.
 *
 * Load-bearing: rows written by the old calculator are still here. They have no
 * `next`, and a row that does not look right is skipped, never a crash.
 */
import { readMine, writeMine } from '@/lib/account';
import type { RankCheck } from '@/lib/api/ranks';
import type { Rank } from '@/lib/ranks';

export type Check = {
  at: number;
  exerciseId: string;
  name: string;
  weightKg: number;
  reps: number;
  rank: Rank;
  next?: RankCheck['next'];
  saved: boolean;
};

const NAME = 'reprush_calc_history_v1';
const KEEP = 20;

const looksRight = (c: any): c is Check =>
  !!c && typeof c.at === 'number' && typeof c.exerciseId === 'string' && typeof c.name === 'string'
  && typeof c.weightKg === 'number' && typeof c.reps === 'number' && typeof c.rank?.tier === 'string';

export function readChecks(): Check[] {
  const list = readMine<unknown>(NAME, []);
  return Array.isArray(list) ? list.filter(looksRight).slice(0, KEEP) : [];
}

/** Newest first. */
export function addCheck(check: Check): void {
  writeMine(NAME, [check, ...readChecks()].slice(0, KEEP));
}

export function markSaved(at: number): void {
  writeMine(NAME, readChecks().map((c) => (c.at === at ? { ...c, saved: true } : c)));
}

export function clearChecks(): void {
  writeMine(NAME, []);
}

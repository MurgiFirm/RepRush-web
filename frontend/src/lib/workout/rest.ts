/**
 * The arithmetic of a rest. All times are ms since the epoch, so midnight is
 * nothing special; a changed phone clock is, and is handled here.
 */

/** One running rest. `totalSec` is its whole length, for the bar. */
export interface Rest {
  startedAt: number;
  endsAt: number;
  totalSec: number;
  sessionId: number;
  /** The row whose tick started it, so un-ticking it can stop it. */
  row: string | null;
}

/** Smaller differences are timer jitter, not someone changing the clock. */
const JUMP_MS = 5000;

/** Whole seconds left, always within 0 to `totalSec`. A clock turned back shows the full rest. */
export function restLeft(rest: Rest, now: number): number {
  if (now < rest.startedAt) return rest.totalSec;
  return Math.min(rest.totalSec, Math.max(0, Math.ceil((rest.endsAt - now) / 1000)));
}

/**
 * How far the wall clock moved beyond real time, in ms; 0 under 5 s. `steady`
 * is a clock nobody can set (`performance.now()`). Trap: some phones stop that
 * clock while asleep, which reads here as a jump forward.
 */
export function clockJump(wallBefore: number, wallNow: number, steadyBefore: number, steadyNow: number): number {
  const jump = Math.round(wallNow - wallBefore - (steadyNow - steadyBefore));
  return Math.abs(jump) < JUMP_MS ? 0 : jump;
}

/** Moves a rest along with a clock that was set; see `clockJump`. */
export const shift = (rest: Rest, ms: number): Rest =>
  ms ? { ...rest, startedAt: rest.startedAt + ms, endsAt: rest.endsAt + ms } : rest;

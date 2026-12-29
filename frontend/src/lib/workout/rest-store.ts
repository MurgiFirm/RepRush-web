'use client';
/**
 * The one rest that is running, `reprush_rest_v1`, on the arithmetic of
 * `rest.ts`. It lives in phone storage as an end time, so leaving the screen,
 * reloading or locking the phone does not lose it.
 *
 * The alert rings from here and nowhere else: once per end time, and only in
 * the tab that started the rest or is on screen.
 *
 * ponytail: a clock set forward while the app is off screen is not noticed
 * (some phones stop the steady clock while asleep, which looks the same), so
 * that rest just ends early.
 */
import { useSyncExternalStore } from 'react';
import { dropMine, readMine, writeMine } from '../account';
import { getPrefs, haptic, sfx } from '../feedback';
import { clockJump, restLeft, shift, type Rest } from './rest';

const KEY = 'reprush_rest_v1';
const MAX_SEC = 3600;
/** A rest that ended longer ago than this (app was closed) says nothing any more. */
const LATE_MS = 60_000;

/** `rang` is the end time that has already made its noise. */
type Stored = Rest & { rang?: number };

export interface RestView {
  /** Seconds left, never below 0 or above `total`. */
  left: number;
  total: number;
  sessionId: number | null;
  /** The row whose tick started it. */
  row: string | null;
  /** True from the end of a rest until `endRest()` or the next `startRest`. */
  over: boolean;
}
const IDLE: RestView = { left: 0, total: 0, sessionId: null, row: null, over: false };

function stored(): Stored | null {
  const v = readMine<Partial<Stored> | null>(KEY, null);
  if (!v || !(v.endsAt! > 0) || !(v.totalSec! > 0)) return null;
  return {
    endsAt: v.endsAt!,
    totalSec: v.totalSec!,
    // The old page stored only the end and the length.
    startedAt: v.startedAt ?? v.endsAt! - v.totalSec! * 1000,
    sessionId: v.sessionId ?? 0,
    row: v.row ?? null,
    rang: v.rang,
  };
}

let view: RestView = IDLE;
let mine = 0; // `startedAt` of the rest this tab wrote
let last: { wall: number; steady: number } | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let woken = false;
const listeners = new Set<() => void>();

const onScreen = () => typeof document !== 'undefined' && !document.hidden;

/** Read the rest as it is now: follow a changed clock, ring if it is due, tell whoever draws it. */
function look() {
  const wall = Date.now();
  const steady = performance.now();
  let jump = last ? clockJump(last.wall, wall, last.steady, steady) : 0;
  // Sleep can look like a jump forward. A jump back can only be the clock.
  if (jump > 0 && (woken || !onScreen())) jump = 0;
  woken = false;
  last = { wall, steady };

  let rest = stored();
  if (rest && jump) {
    rest = { ...shift(rest, jump), rang: rest.rang === undefined ? undefined : rest.rang + jump } as Stored;
    if (mine) mine += jump;
    writeMine(KEY, rest);
  }
  const left = rest ? restLeft(rest, wall) : 0;
  if (rest && left === 0 && rest.rang !== rest.endsAt && (mine === rest.startedAt || onScreen())) {
    writeMine(KEY, { ...rest, rang: rest.endsAt });
    if (wall - rest.endsAt < LATE_MS && getPrefs().restAlert) {
      sfx('rest');
      haptic([80, 60, 120]);
    }
  }
  const next: RestView = rest
    ? { left, total: rest.totalSec, sessionId: rest.sessionId || null, row: rest.row, over: left === 0 }
    : IDLE;
  if (next.left !== view.left || next.total !== view.total || next.sessionId !== view.sessionId
    || next.row !== view.row || next.over !== view.over) {
    view = next;
    listeners.forEach((l) => l());
  }
  // The clock only ticks while there is something to count.
  if (left > 0 && !timer) timer = setInterval(look, 250);
  if (left === 0 && timer) { clearInterval(timer); timer = null; last = null; }
}

if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { woken = true; look(); });
  window.addEventListener('storage', (e) => { if (!e.key || e.key.startsWith(KEY)) look(); });
}

function put(rest: Rest) {
  mine = rest.startedAt;
  writeMine(KEY, rest);
  last = null;
  look();
}

/** 0 seconds means this lift has no rest: nothing happens, and a running one keeps going. */
export function startRest(sec: number, sessionId: number, row: string | null): void {
  if (!(sec > 0)) return;
  const total = Math.min(MAX_SEC, Math.round(sec));
  const now = Date.now();
  put({ startedAt: now, endsAt: now + total * 1000, totalSec: total, sessionId, row });
}

/** Seconds on (or off) the end time. After the end it starts again from now. */
export function addRest(sec: number): void {
  const rest = stored();
  if (!rest) return;
  const now = Date.now();
  if (restLeft(rest, now) === 0) return sec > 0 ? startRest(sec, rest.sessionId, rest.row) : undefined;
  const total = Math.min(MAX_SEC, Math.max(1, rest.totalSec + sec));
  put({ ...rest, endsAt: rest.endsAt + (total - rest.totalSec) * 1000, totalSec: total });
}

/** Stop it, without the alert. */
export function endRest(): void {
  dropMine(KEY);
  look();
}

/** Only when this row started it: un-ticking another set leaves the rest alone. */
export function endRestOf(row: string): void {
  if (stored()?.row === row) endRest();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  look();
  return () => { listeners.delete(listener); };
}

export const useRest = (): RestView => useSyncExternalStore(subscribe, () => view, () => IDLE);

/** For checks and for code outside React: the rest as of now. */
export function restNow(): RestView {
  look();
  return view;
}

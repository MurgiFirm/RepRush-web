/**
 * Days as `'YYYY-MM-DD'` strings on the phone's own clock.
 *
 * Why this exists: `toISOString().slice(0, 10)` is the UTC day, which east of
 * Greenwich is still yesterday for the first hours of every morning. Arithmetic
 * goes through Date.UTC (as in `docs/v3/contracts/code/day.ts`), so a clock
 * change can neither lose nor double a day.
 */
const DAY_MS = 86_400_000;
const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** The calendar day `d` falls on where the phone is. */
export const localDay = (d: Date = new Date()): string =>
  `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** A real calendar day. `2026-02-30` is not one: `Date` would quietly read it as 2 March. */
export const isDayKey = (v: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v)) && addDays(v, 0) === v;

/** `n` days after `day`; negative goes back. */
export const addDays = (day: string, n: number): string =>
  new Date(utc(day) + n * DAY_MS).toISOString().slice(0, 10);

/** Whole days from `a` to `b`. Positive when `b` is later. */
export const diffDays = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / DAY_MS);

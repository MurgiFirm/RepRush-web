/**
 * One place that writes every weight, length, date and time on a v3 screen.
 *
 * Why it exists: kilos and pounds were converted screen by screen, so half of
 * them forgot. Stored numbers stay kg and cm; only these functions turn them
 * into words.
 *
 * Load-bearing: no React and nothing from the browser here.
 * tools/checks/kit-game.mjs runs this file under node in three time zones.
 * Nonsense in gives "–", never "NaN kg" or "Invalid Date".
 */
import { CM_PER_IN, KG_PER_LB, feetInches } from '@/lib/units';

const DASH = '–';
const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const real = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;
/** `en-US` grouping, no trailing zeros, and never "-0". */
const group = (n: number, places: number) =>
  (round(n, places) || 0).toLocaleString('en-US', { maximumFractionDigits: places });

/** A count: "1,912"; from a million "1.3M"; from ten million no decimal. */
export function num(n: number): string {
  if (!real(n)) return DASH;
  const size = Math.abs(Math.round(n));
  return size >= 1e6 ? `${group(n / 1e6, size >= 1e7 ? 0 : 1)}M` : group(n, 0);
}

export interface Formats {
  unit: 'kg' | 'lb';
  lengthUnit: 'cm' | 'in';
  /** The smallest jump a weight control offers: 2.5 kg or 5 lb. */
  step: number;
  /** `bare` leaves the unit off. */
  weight(kg: number, o?: { bare?: boolean }): string;
  /** "110 kg × 3". No weight reads as reps alone; `bodyweight` puts a plus on the added load. */
  set(kg: number, reps: number, o?: { bare?: boolean; bodyweight?: boolean }): string;
  /** A total: tonnes from 1,000 kg, millions from 1,000,000 lb. */
  volume(kg: number): string;
  length(cm: number): string;
  height(cm: number): string;
  /** What someone typed, as the kg to store (to 10 g). NaN stays NaN. */
  toKg(shown: number): number;
  /** Stored kg as the number for an input: 2 places in kg, 1 in lb. */
  fromKg(kg: number): number;
}

function make(imperial: boolean): Formats {
  const unit = imperial ? 'lb' : 'kg';
  const places = imperial ? 1 : 2;
  const shown = (kg: number) => (imperial ? kg / KG_PER_LB : kg);
  const size = (n: number) => real(n) && n >= 0;

  const weight: Formats['weight'] = (kg, o) =>
    real(kg) ? `${group(shown(kg), places)}${o?.bare ? '' : ` ${unit}`}` : DASH;

  return {
    unit,
    lengthUnit: imperial ? 'in' : 'cm',
    step: imperial ? 5 : 2.5,
    weight,
    set: (kg, reps, o) => {
      if (!size(kg) || !size(reps)) return DASH;
      const r = Math.round(reps);
      if (round(shown(kg), places) === 0) return `${group(r, 0)} ${r === 1 ? 'rep' : 'reps'}`;
      return `${o?.bodyweight ? '+' : ''}${weight(kg, o)} × ${group(r, 0)}`;
    },
    volume: (kg) => {
      if (!size(kg)) return DASH;
      const v = Math.round(shown(kg));
      if (imperial) return v >= 1e6 ? `${group(v / 1e6, 1)}M lb` : `${group(v, 0)} lb`;
      // Rounded first, so 999.6 kg is "1 t" and 99.96 t is "100 t".
      if (v < 1000) return `${v} kg`;
      return `${group(kg / 1000, round(kg / 1000, 1) < 100 ? 1 : 0)} t`;
    },
    length: (cm) => (size(cm) ? `${group(imperial ? cm / CM_PER_IN : cm, 1)} ${imperial ? 'in' : 'cm'}` : DASH),
    height: (cm) => {
      if (!size(cm)) return DASH;
      return imperial ? feetInches(cm / CM_PER_IN) : `${Math.round(cm)} cm`;
    },
    toKg: (n) => (real(n) ? round(imperial ? n * KG_PER_LB : n, 2) : NaN),
    fromKg: (kg) => (real(kg) ? round(shown(kg), places) : NaN),
  };
}

const METRIC = make(false);
const IMPERIAL = make(true);

/** The same object every time for one unit system, so it is safe in a dependency list. */
export const formats = (unit: 'metric' | 'imperial'): Formats => (unit === 'imperial' ? IMPERIAL : METRIC);

type When = string | Date | null | undefined;
const DATE_ONLY = /^(\d{4})-(\d\d)-(\d\d)$/;

/** `YYYY-MM-DD` is a local day: `new Date()` alone would read it as UTC midnight. */
function parse(date: When): Date | null {
  if (date instanceof Date) return Number.isNaN(date.getTime()) ? null : date;
  if (typeof date !== 'string') return null;
  const only = DATE_ONLY.exec(date);
  if (!only) return parse(new Date(date));
  const [y, m, d] = only.slice(1).map(Number);
  const local = new Date(y, m - 1, d);
  return local.getMonth() === m - 1 && local.getDate() === d ? local : null;
}

/** Calendar days, not hours: a day of 23 or 25 hours is still one day. */
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;

/** "Today", "Yesterday", "Tomorrow", a weekday for the last 6 days, else "19 December" (with the year if not this one). */
export function day(date: When, now: Date = new Date()): string {
  const d = parse(date);
  if (!d) return DASH;
  const diff = dayNumber(d) - dayNumber(now);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  if (diff < 0 && diff >= -6) return WEEKDAYS[d.getDay()];
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

/** "Just now", "20 min ago", "2 h ago", then `day()`. A bare date has no time, so it is always `day()`. */
export function ago(date: When, now: Date = new Date()): string {
  const d = parse(date);
  if (!d) return DASH;
  const ms = now.getTime() - d.getTime();
  // Phone clocks run a little off the server's: up to 5 minutes ahead is now.
  if ((typeof date === 'string' && DATE_ONLY.test(date)) || ms < -5 * MIN || ms >= DAY) return day(d, now);
  if (ms < MIN) return 'Just now';
  return ms < HOUR ? `${Math.floor(ms / MIN)} min ago` : `${Math.floor(ms / HOUR)} h ago`;
}

/** Time remaining: "2 d 14 h", "9 h", "4 min". Never below "1 min" until it is zero. */
export function left(ms: number): string {
  if (!real(ms)) return DASH;
  if (ms <= 0) return '0 min';
  if (ms < HOUR) return `${Math.max(1, Math.floor(ms / MIN))} min`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h`;
  const h = Math.floor((ms % DAY) / HOUR);
  return `${group(Math.floor(ms / DAY), 0)} d${h ? ` ${h} h` : ''}`;
}

/** A length of time in words: "52 min", "1 h 5 min". */
export function mins(sec: number): string {
  if (!real(sec) || sec < 0) return DASH;
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${group(Math.floor(m / 60), 0)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** A running timer: "24:45", "1:02:10". */
export function clock(sec: number): string {
  if (!real(sec)) return DASH;
  const s = Math.max(0, Math.floor(sec));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const rest = `${two(s % 60)}`;
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${rest}` : `${Math.floor(s / 60)}:${rest}`;
}

/**
 * Splits a printed value into the number to count up and the words around it.
 * Null for anything with a second number ("5′ 10″", "24:45") or none ("Squat"):
 * those are shown as they are.
 */
export function countParts(text: string): { pre: string; n: number; places: number; post: string } | null {
  const m = /^([+\-]?)((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?)(\D*)$/.exec(text);
  return m ? { pre: m[1], n: Number(m[2].replace(/,/g, '')), places: m[3]?.length ?? 0, post: m[4] } : null;
}

/** Throws on the first wrong line. Local dates only, so it holds in any time zone. */
export function __selfcheck(): string {
  const is = (got: unknown, want: unknown) => {
    if (!Object.is(got, want)) throw new Error(`format: got "${got}", want "${want}"`);
  };
  const kg = formats('metric');
  const lb = formats('imperial');

  is(kg.weight(82.5), '82.5 kg'); is(lb.weight(82.5), '181.9 lb'); is(kg.weight(61.25), '61.25 kg');
  is(kg.weight(1100), '1,100 kg'); is(kg.weight(100, { bare: true }), '100');
  is(kg.set(110, 3), '110 kg × 3'); is(kg.set(0, 8), '8 reps'); is(kg.set(0, 1), '1 rep');
  is(kg.set(10, 6, { bodyweight: true }), '+10 kg × 6'); is(kg.set(0, 9, { bodyweight: true }), '9 reps');
  is(kg.set(110, 3, { bare: true }), '110 × 3');
  is(kg.volume(640), '640 kg'); is(kg.volume(9400), '9.4 t'); is(kg.volume(999.6), '1 t');
  is(kg.volume(48_200), '48.2 t'); is(kg.volume(99_960), '100 t'); is(kg.volume(1_284_500), '1,285 t');
  is(lb.volume(9800), '21,605 lb'); is(lb.volume(1_270_000), '2.8M lb'); is(kg.volume(0), '0 kg');
  is(kg.height(178), '178 cm'); is(lb.height(178), '5′ 10″'); is(lb.height(71.6 * CM_PER_IN), '6′ 0″');
  is(kg.length(84), '84 cm'); is(lb.length(84), '33.1 in');
  is(lb.toKg(135), 61.23); is(lb.fromKg(61.23), 135); is(kg.fromKg(61.23), 61.23);
  for (let x = 45; x <= 700; x += 0.5) is(lb.fromKg(lb.toKg(x)), x);
  is(kg.unit, 'kg'); is(lb.unit, 'lb'); is(kg.step, 2.5); is(lb.step, 5); is(lb.lengthUnit, 'in');

  is(num(1912), '1,912'); is(num(1_300_000), '1.3M'); is(num(12_600_000), '13M'); is(num(0), '0');

  for (const bad of [null, undefined, NaN, Infinity] as unknown as number[]) {
    for (const f of [kg.weight, kg.volume, kg.length, kg.height, lb.weight, num, left, mins, clock]) is(f(bad), '–');
    is(kg.set(bad, 3), '–'); is(kg.set(100, bad), '–'); is(kg.toKg(bad), NaN); is(lb.fromKg(bad), NaN);
  }
  for (const bad of [null, undefined, '', 'soon', '2026-02-30', new Date('x')] as unknown as Date[]) {
    is(day(bad), '–'); is(ago(bad), '–');
  }

  const at = (m: number, d: number, h = 12, min = 0, y = 2026) => new Date(y, m - 1, d, h, min);
  const now = at(12, 28);
  is(day('2026-12-28', now), 'Today'); is(day('2026-12-27', now), 'Yesterday'); is(day('2026-12-29', now), 'Tomorrow');
  is(day('2026-12-24', now), 'Thursday'); is(day('2026-12-22', now), 'Tuesday'); is(day('2026-12-21', now), '21 December');
  is(day('2025-12-19', now), '19 December 2025');
  is(ago(at(12, 28, 11, 40), now), '20 min ago'); is(ago(at(12, 28, 10), now), '2 h ago');
  is(ago(at(12, 28, 12, 5), now), 'Just now'); is(ago(at(12, 28, 12, 6), now), 'Today');
  is(ago(at(12, 27, 11), now), 'Yesterday'); is(ago('2026-12-28', now), 'Today');
  is(ago(at(12, 28, 10).toISOString(), now), '2 h ago');

  // The days clocks change in 2026: New York 8 March and 1 November, Auckland 5 April and 27 September.
  for (const [m, d] of [[3, 8], [11, 1], [4, 5], [9, 27]]) {
    is(day(at(m, d, 0, 15), at(m, d, 23, 45)), 'Today');
    // Past 24 hours even across the short day: under that, `ago` counts hours.
    is(ago(at(m, d, 0, 15), at(m, d + 1, 1, 45)), 'Yesterday');
    is(day(at(m, d, 23, 45), at(m, d + 1, 0, 15)), 'Yesterday');
    is(day(at(m, d - 1, 12), at(m, d + 1, 0, 15)), WEEKDAYS[at(m, d - 1).getDay()]);
  }

  is(left(2 * DAY + 14 * HOUR + 5 * MIN), '2 d 14 h'); is(left(9 * HOUR + 59 * MIN), '9 h'); is(left(4 * MIN), '4 min');
  is(left(1), '1 min'); is(left(0), '0 min'); is(left(-5), '0 min'); is(left(1000 * DAY), '1,000 d');
  is(mins(3120), '52 min'); is(mins(3900), '1 h 5 min'); is(mins(3600), '1 h'); is(mins(0), '0 min');
  is(clock(1485), '24:45'); is(clock(3730), '1:02:10'); is(clock(-3), '0:00');

  is(countParts('148')?.n, 148); is(countParts('1,912')?.n, 1912); is(countParts('9.4 t')?.places, 1);
  is(countParts('+268')?.pre, '+'); is(countParts('82%')?.post, '%');
  for (const words of ['Squat', '5′ 10″', '24:45', '1 h 5 min', '–', '']) is(countParts(words), null);
  return 'format ok';
}

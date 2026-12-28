/**
 * Days and weeks, in a person's own time zone.
 *
 * Why this exists: a streak, a quest and a heatmap all ask "which day was
 * that?", and the only right answer is the one on the person's own clock.
 * Before this file every caller used the server's clock (Dhaka) or UTC, so the
 * same workout could land on two different days in two parts of the app.
 *
 * Two ideas carry all of it:
 *  - an *instant* is a Date. It has no day until a zone is given.
 *  - a *day* is a plain string, `YYYY-MM-DD`. Day arithmetic is done on the
 *    calendar (through Date.UTC), never by adding 24 hours, which is why 23 and
 *    25 hour days cannot break or double a streak.
 *
 * Rejected: a date library. `Intl` ships with Node, knows every zone, and is
 * the only thing here that needs to.
 */

/** Accounts made before zones were stored. The server ran on Dhaka time, so their history already means this. */
export const DEFAULT_TIME_ZONE = 'Asia/Dhaka';

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

/** True for a zone this server can format in, e.g. `Europe/London`. */
export function isTimeZone(v: unknown): v is string {
  // `+06:00` is accepted by newer Node versions; only named zones know about DST.
  if (typeof v !== 'string' || v.length > 64 || !/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(v)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

/** The zone "today" is read in for this account. */
export const zoneOf = (user: { timeZone?: string | null } | null | undefined): string =>
  user?.timeZone || DEFAULT_TIME_ZONE;

// Building a formatter costs about 50 µs and a heatmap asks 365 times, so each zone keeps one.
const formatters = new Map<string, Intl.DateTimeFormat>();

function parts(at: Date, zone: string) {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
    });
    formatters.set(zone, f);
  }
  const out: Record<string, string> = {};
  for (const p of f.formatToParts(at)) out[p.type] = p.value;
  return out;
}

/** The day an instant falls on in a zone. */
export function dayKey(at: Date, zone: string): string {
  const p = parts(at, zone);
  return `${p.year.padStart(4, '0')}-${p.month}-${p.day}`;
}

/** The clock hour, 0 to 23. For "send at 17:00 their time". */
export const hourOf = (at: Date, zone: string): number => Number(parts(at, zone).hour);

/** A real calendar day. `2026-02-30` is not one. */
export function isDayKey(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const ms = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v;
}

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number): string =>
  new Date(utc(day) + n * DAY_MS).toISOString().slice(0, 10);

/** Whole days from `a` to `b`. Positive when `b` is later. */
export const diffDays = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / DAY_MS);

/** 0 is Sunday, 6 is Saturday. */
export const weekday = (day: string): number => new Date(utc(day)).getUTCDay();

/** First day of the week holding `day`. `firstDay` is 1 for Monday (quests, leagues) or 0 for Sunday (display only). */
export const weekStart = (day: string, firstDay: 0 | 1 = 1): string =>
  addDays(day, -((weekday(day) - firstDay + 7) % 7));

/** ISO week, e.g. `2026-W32`. Weeks start on Monday and belong to the year holding their Thursday. */
export function isoWeek(day: string): string {
  const thursday = addDays(weekStart(day), 3);
  const year = thursday.slice(0, 4);
  return `${year}-W${String(Math.floor(diffDays(`${year}-01-01`, thursday) / 7) + 1).padStart(2, '0')}`;
}

/**
 * The first instant of a day in a zone.
 *
 * Found by searching, not by subtracting an offset: some zones change their
 * clocks at midnight, so 00:00 may not exist that day and the day begins at 01:00.
 * Every zone sits within 14 hours of UTC, so a 16 hour window always holds the answer.
 */
export function startOfDay(day: string, zone: string): Date {
  let lo = utc(day) - 16 * 60 * MINUTE_MS; // always still the day before
  let hi = utc(day) + 16 * 60 * MINUTE_MS; // always this day or later
  while (hi - lo > MINUTE_MS) {
    const mid = lo + Math.floor((hi - lo) / 2 / MINUTE_MS) * MINUTE_MS;
    if (dayKey(new Date(mid), zone) >= day) hi = mid;
    else lo = mid;
  }
  return new Date(hi);
}

/** Midday of a day, for turning a date somebody picked into an instant that cannot slip to its neighbour. */
export const noonOf = (day: string, zone: string): Date =>
  new Date(startOfDay(day, zone).getTime() + 12 * 60 * MINUTE_MS);

/**
 * The day a workout belongs to: the day it began, where it began.
 *
 * Uses the zone saved on the session, not the account's zone of today, so
 * flying home never moves old workouts. 23:50 to 00:40 is one workout on the first day.
 */
export const sessionDay = (s: { startedAt: Date | string; timeZone?: string | null }): string =>
  dayKey(new Date(s.startedAt), s.timeZone || DEFAULT_TIME_ZONE);

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const eq = (got: unknown, want: unknown, what: string) => {
    if (got !== want) throw new Error(`day: ${what}: expected ${want}, got ${got}`);
  };
  const hours = (day: string, zone: string) =>
    (startOfDay(addDays(day, 1), zone).getTime() - startOfDay(day, zone).getTime()) / 3_600_000;

  // One instant, two days.
  const at = new Date('2026-08-06T20:30:00Z');
  eq(dayKey(at, 'Asia/Dhaka'), '2026-08-07', 'Dhaka is already tomorrow');
  eq(dayKey(at, 'America/New_York'), '2026-08-06', 'New York is still today');
  eq(hourOf(at, 'Asia/Dhaka'), 2, 'hour in Dhaka');
  eq(hourOf(new Date('2026-08-06T18:00:00Z'), 'Asia/Dhaka'), 0, 'midnight is hour 0, not 24');

  // Midnights, including offsets that are not whole hours.
  eq(startOfDay('2026-08-07', 'Asia/Dhaka').toISOString(), '2026-08-06T18:00:00.000Z', 'Dhaka midnight');
  eq(startOfDay('2026-08-07', 'Asia/Kathmandu').toISOString(), '2026-08-06T18:15:00.000Z', 'Kathmandu midnight');
  eq(startOfDay('2026-08-07', 'Pacific/Kiritimati').toISOString(), '2026-08-06T10:00:00.000Z', 'UTC+14');
  eq(startOfDay('2026-08-07', 'Pacific/Pago_Pago').toISOString(), '2026-08-07T11:00:00.000Z', 'UTC-11');

  // Short, long and midnight-less days.
  eq(hours('2026-03-29', 'Europe/London'), 23, 'spring forward');
  eq(hours('2026-10-25', 'Europe/London'), 25, 'fall back');
  eq(startOfDay('2018-11-04', 'America/Sao_Paulo').toISOString(), '2018-11-04T03:00:00.000Z', 'a day that begins at 01:00');
  eq(dayKey(startOfDay('2018-11-04', 'America/Sao_Paulo'), 'America/Sao_Paulo'), '2018-11-04', 'and is still that day');
  eq(diffDays('2026-03-28', '2026-03-30'), 2, 'days across a clock change');

  // Calendar edges.
  eq(addDays('2026-12-31', 1), '2027-01-01', 'year end');
  eq(addDays('2028-02-28', 1), '2028-02-29', 'leap day');
  eq(isDayKey('2026-02-30'), false, 'not a real day');
  eq(weekStart('2026-08-09'), '2026-08-03', 'Sunday belongs to the Monday before');
  eq(weekStart('2026-08-09', 0), '2026-08-09', 'Sunday first');
  eq(isoWeek('2026-01-01'), '2026-W01', 'first week');
  eq(isoWeek('2027-01-01'), '2026-W53', 'January can belong to last year');
  eq(isoWeek('2024-12-30'), '2025-W01', 'December can belong to next year');

  // A workout is counted once, on the day it began, wherever that was.
  eq(sessionDay({ startedAt: '2026-08-06T17:50:00Z', timeZone: 'Asia/Dhaka' }), '2026-08-06', '23:50 start');
  eq(sessionDay({ startedAt: '2026-08-06T17:50:00Z', timeZone: null }), '2026-08-06', 'old rows read as Dhaka');

  eq(isTimeZone('Europe/London'), true, 'a zone');
  eq(isTimeZone('Mars/Base'), false, 'not a zone');
  eq(isTimeZone('+06:00'), false, 'an offset is not a zone');
  return 'days ok';
};

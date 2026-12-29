/**
 * The numbers behind Statistics, the calendar and History, worked out on the phone.
 *
 * Derived from the history rows rather than stored or asked for, so an edited or deleted workout
 * is right at once. Load-bearing: a workout belongs to the LOCAL day of `startedAt`; never cut an
 * ISO string for its date, that is the UTC day and is yesterday for much of the morning east of London.
 */
export type StatsWindow = 7 | 30 | 182 | 365;
export interface StatsPrefs { weekStart: 'monday' | 'sunday'; analysisWindow: 'rolling' | 'calendar' }
/** The part of a history row these helpers read; `PastRow` from `lib/api/history` fits. */
export interface StatsRow {
  id: number;
  startedAt: string;
  durationSec: number | null;
  totalVolume: number;
  totalSets: number;
  exercises: { name: string; sets: number }[];
}
export interface Bar { label: string; value: number }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD` in this device's time zone. */
export function localDay(when: string | Date): string {
  const d = new Date(when);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const at = (y: number, m: number, d: number) => new Date(y, m, d);
const addDays = (d: Date, n: number) => at(d.getFullYear(), d.getMonth(), d.getDate() + n);
const backToWeekStart = (d: Date, weekStart: StatsPrefs['weekStart']) =>
  (d.getDay() - (weekStart === 'sunday' ? 0 : 1) + 7) % 7;
const weekOf = (d: Date, weekStart: StatsPrefs['weekStart']) => addDays(d, -backToWeekStart(d, weekStart));

/** First day the window counts. Rolling: today and the days before it. Calendar: this week, month, half or year. */
function windowStart(window: StatsWindow, prefs: StatsPrefs, today: Date): Date {
  if (prefs.analysisWindow !== 'calendar') return addDays(today, 1 - window);
  if (window === 7) return weekOf(today, prefs.weekStart);
  if (window === 30) return at(today.getFullYear(), today.getMonth(), 1);
  if (window === 182) return at(today.getFullYear(), today.getMonth() < 6 ? 0 : 6, 1);
  return at(today.getFullYear(), 0, 1);
}

/** Empty buckets from `start` to `today`, oldest first, filled from `rows` by `key`. */
function buckets(
  start: Date, today: Date, rows: StatsRow[],
  floor: (d: Date) => Date, next: (d: Date) => Date, label: (d: Date) => string, value: (r: StatsRow) => number,
): Bar[] {
  const out = new Map<string, Bar>();
  for (let d = floor(start); d <= today; d = next(d)) out.set(localDay(d), { label: label(d), value: 0 });
  for (const r of rows) {
    const bar = out.get(localDay(floor(new Date(r.startedAt))));
    if (bar) bar.value += value(r);
  }
  return Array.from(out.values());
}

/** The lift in most workouts, then with most sets, then first by name. */
function favouriteOf(rows: StatsRow[]): string | null {
  const lifts = new Map<string, { workouts: number; sets: number }>();
  for (const r of rows) {
    for (const e of r.exercises) {
      const l = lifts.get(e.name) ?? { workouts: 0, sets: 0 };
      lifts.set(e.name, { workouts: l.workouts + 1, sets: l.sets + e.sets });
    }
  }
  const sorted = Array.from(lifts).sort(
    ([a, x], [b, y]) => y.workouts - x.workouts || y.sets - x.sets || a.localeCompare(b),
  );
  return sorted[0]?.[0] ?? null;
}

/**
 * Totals and chart bars for one window. `bars` is volume in kg: by day for 7 and 30, by week for 182,
 * by month for 365. `perWeek` is workouts per week. The first week or month may be a partial one.
 */
export function statsFor(rows: StatsRow[], window: StatsWindow, prefs: StatsPrefs, now: Date) {
  const today = at(now.getFullYear(), now.getMonth(), now.getDate());
  const start = windowStart(window, prefs, today);
  const from = localDay(start), to = localDay(today);
  const inside = rows.filter((r) => { const d = localDay(r.startedAt); return d >= from && d <= to; });
  const timed = inside.filter((r) => r.durationSec != null);
  const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const day = (d: Date) => at(d.getFullYear(), d.getMonth(), d.getDate());
  const week = (d: Date) => weekOf(d, prefs.weekStart);
  const month = (d: Date) => at(d.getFullYear(), d.getMonth(), 1);
  const volume = (r: StatsRow) => r.totalVolume;
  const bars =
    window <= 30 ? buckets(start, today, inside, day, (d) => addDays(d, 1), short, volume)
    : window === 182 ? buckets(start, today, inside, week, (d) => addDays(d, 7), short, volume)
    : buckets(start, today, inside, month, (d) => at(d.getFullYear(), d.getMonth() + 1, 1), (d) => MONTHS[d.getMonth()], volume);
  return {
    volumeKg: inside.reduce((n, r) => n + r.totalVolume, 0),
    workouts: inside.length,
    averageSec: timed.length ? Math.round(timed.reduce((n, r) => n + r.durationSec!, 0) / timed.length) : 0,
    sets: inside.reduce((n, r) => n + r.totalSets, 0),
    favourite: favouriteOf(inside),
    bars,
    perWeek: buckets(start, today, inside, week, (d) => addDays(d, 7), short, () => 1),
  };
}

/**
 * The calendar grid for one month. `month` is 0 to 11, as in `Date`. Cells outside the month have
 * `day: null`; `id` is the newest workout of that day when `rows` are newest first, as history is.
 */
export function monthOf(rows: StatsRow[], year: number, month: number, weekStart: StatsPrefs['weekStart']) {
  const first = at(year, month, 1);
  const prefix = localDay(first).slice(0, 8);
  const inside = rows.filter((r) => localDay(r.startedAt).startsWith(prefix));
  const cells: { day: number | null; trained: boolean; id: number | null }[] = [];
  const blank = () => cells.push({ day: null, trained: false, id: null });
  for (let i = backToWeekStart(first, weekStart); i > 0; i--) blank();
  const days = at(year, month + 1, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const hit = inside.find((r) => localDay(r.startedAt) === prefix + pad(day));
    cells.push({ day, trained: !!hit, id: hit?.id ?? null });
  }
  while (cells.length % 7) blank();
  return {
    weeks: Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7)),
    workouts: inside.length,
    seconds: inside.reduce((n, r) => n + (r.durationSec ?? 0), 0),
  };
}

/** History grouped under `YYYY-MM`, in the order the rows came. */
export function byMonth<R extends { startedAt: string }>(rows: R[]): { month: string; rows: R[] }[] {
  const out = new Map<string, R[]>();
  for (const r of rows) {
    const month = localDay(r.startedAt).slice(0, 7);
    if (!out.has(month)) out.set(month, []);
    out.get(month)!.push(r);
  }
  return Array.from(out, ([month, rows]) => ({ month, rows }));
}

export function __selfcheck(): string {
  const check = (ok: boolean, msg: string) => { if (!ok) throw new Error(`history-stats: ${msg}`); };
  const row = (id: number, y: number, m: number, d: number, lifts: [string, number][] = [['Squat', 3]]): StatsRow => ({
    id, startedAt: new Date(y, m, d, 0, 30).toISOString(), durationSec: 600, totalVolume: 100, totalSets: 3,
    exercises: lifts.map(([name, sets]) => ({ name, sets })),
  });
  const now = new Date(2026, 11, 28, 12); // a Monday
  const rows = [
    row(5, 2026, 11, 28), row(4, 2026, 11, 27, [['Bench', 5]]), row(3, 2026, 11, 22, [['Bench', 3]]),
    row(2, 2026, 11, 21), row(1, 2026, 0, 1),
  ];
  const rolling = { weekStart: 'monday', analysisWindow: 'rolling' } as const;
  const calendar = { weekStart: 'monday', analysisWindow: 'calendar' } as const;

  const seven = statsFor(rows, 7, rolling, now);
  check(seven.workouts === 3 && seven.volumeKg === 300 && seven.sets === 9 && seven.averageSec === 600, 'rolling 7 totals');
  check(seven.bars.length === 7 && seven.bars[6].value === 100, 'rolling 7 bars by day');
  check(seven.favourite === 'Bench', 'favourite: two workouts beat one');
  check(statsFor(rows, 7, calendar, now).workouts === 1, 'calendar week starting Monday');
  check(statsFor(rows, 7, { ...calendar, weekStart: 'sunday' }, now).workouts === 2, 'calendar week starting Sunday');
  check(statsFor(rows, 30, calendar, now).bars.length === 28, 'calendar month has a bar per day so far');
  check(statsFor(rows, 182, calendar, now).workouts === 4, 'half year starts 1 July');
  const year = statsFor(rows, 365, calendar, now);
  check(year.workouts === 5 && year.bars.length === 12 && year.bars[0].value === 100, 'calendar year by month');
  const none = statsFor([], 30, rolling, now);
  check(none.workouts === 0 && none.averageSec === 0 && none.favourite === null && none.bars.length === 30, 'empty');

  const dec = monthOf(rows, 2026, 11, 'monday');
  check(dec.weeks.every((w) => w.length === 7) && dec.weeks[0][0].day === null && dec.weeks[0][1].day === 1, 'Dec 2026 starts on a Tuesday');
  check(dec.workouts === 4 && dec.seconds === 2400, 'month totals');
  check(dec.weeks[4][0].day === 28 && dec.weeks[4][0].trained && dec.weeks[4][0].id === 5, 'the trained day');
  check(monthOf(rows, 2027, 1, 'monday').weeks.length === 4, 'February 2027 fits four Monday weeks');
  check(monthOf(rows, 2027, 1, 'sunday').weeks.length === 5, 'and five Sunday weeks');
  const months = byMonth(rows);
  check(months.length === 2 && months[0].month === '2026-12' && months[1].rows[0].id === 1, 'by month');
  return 'history-stats ok';
}

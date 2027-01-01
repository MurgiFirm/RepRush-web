/**
 * The rules behind the Health pages: which measurements there are, what "changed"
 * means, how many days in a row creatine was taken, and how a bodyweight still on
 * the phone sits among the ones the server has.
 *
 * `tools/checks/health.mjs` runs this file, so it imports nothing.
 * Stored values are kg, cm and percent; only the screen turns them into words.
 */
export type Kind = 'weight' | 'length' | 'percent';
export type MetricId =
  | 'bodyweight' | 'waist' | 'chest' | 'arms' | 'neck' | 'bodyFat' | 'shoulders' | 'thighs' | 'hips';

export type Metric = {
  id: MetricId;
  name: string;
  kind: Kind;
  /** The server's names. Two for a limb: right first. */
  keys: string[];
  /** Where the ruler starts when there is nothing yet, in cm or percent. */
  start: number;
};

export const METRICS: Metric[] = [
  { id: 'bodyweight', name: 'Bodyweight', kind: 'weight', keys: ['bodyweight'], start: 70 },
  { id: 'waist', name: 'Waist', kind: 'length', keys: ['waist'], start: 85 },
  { id: 'chest', name: 'Chest', kind: 'length', keys: ['chest'], start: 100 },
  { id: 'arms', name: 'Arms', kind: 'length', keys: ['rightBicep', 'leftBicep'], start: 35 },
  { id: 'neck', name: 'Neck', kind: 'length', keys: ['neck'], start: 38 },
  { id: 'bodyFat', name: 'Body fat', kind: 'percent', keys: ['bodyFat'], start: 20 },
  { id: 'shoulders', name: 'Shoulders', kind: 'length', keys: ['shoulder'], start: 115 },
  { id: 'thighs', name: 'Thighs', kind: 'length', keys: ['rightThigh', 'leftThigh'], start: 55 },
  { id: 'hips', name: 'Hips', kind: 'length', keys: ['hip'], start: 95 },
];

export const metricOf = (id: string | null | undefined): Metric => METRICS.find((m) => m.id === id) ?? METRICS[0];

export type Entry = {
  /** 0 while it is still only on the phone. */
  id: number;
  value: number;
  date: string;
  key: string;
  waiting?: boolean;
};

const DAY = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const before = (day: string, n: number) => new Date(at(day) - n * DAY).toISOString().slice(0, 10);

/** Days since 1970: a chart's x, so a week off shows as a week. */
export const dayNumber = (day: string): number => at(day) / DAY;

export const RANGES = [
  { name: '1 month', days: 30 },
  { name: '3 months', days: 91 },
  { name: '1 year', days: 365 },
  { name: 'All', days: null },
] as const;

/** Entries inside the window ending today, oldest first. */
export function inRange(entries: Entry[], days: number | null, today: string): Entry[] {
  const from = days === null ? '' : before(today, days);
  return entries.filter((e) => e.date >= from).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
}

/** "Steady", "Up 1.2 kg" or "Down 2 cm". Within half a kg, cm or percent is steady. */
export function changeWords(delta: number, show: (size: number) => string): string {
  if (Math.abs(delta) <= 0.5) return 'Steady';
  return `${delta > 0 ? 'Up' : 'Down'} ${show(Math.abs(delta))}`;
}

/** Bodyweights not sent yet, laid over the server's. One for the same day replaces its row. */
export function withQueued(rows: Entry[], queued: { weightKg: number; date?: string }[], today: string): Entry[] {
  const mine = new Map(queued.map((q) => [q.date ?? today, q.weightKg]));
  const out = rows.filter((r) => !mine.has(r.date));
  mine.forEach((value, date) => out.push({ id: 0, value, date, key: 'bodyweight', waiting: true }));
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
}

/** Days in a row up to today, or up to yesterday while today is still open. */
export function daysInARow(taken: ReadonlySet<string>, today: string): number {
  let back = taken.has(today) ? 0 : 1;
  let n = 0;
  while (taken.has(before(today, back++))) n++;
  return n;
}

/** The history asked for is 60 days, so 60 means "at least". */
export function rowWords(n: number): string {
  if (n <= 0) return 'Day one starts now';
  if (n >= 60) return '60+ days in a row';
  return `${n} ${n === 1 ? 'day' : 'days'} in a row`;
}

export function __selfcheck(): string {
  const is = (got: unknown, want: unknown, what: string) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`health: ${what}: ${JSON.stringify(got)}`);
  };
  const kg = (n: number) => `${Math.round(n * 10) / 10} kg`;
  is([changeWords(0.5, kg), changeWords(-0.5, kg), changeWords(1.2, kg), changeWords(-2, kg)],
    ['Steady', 'Steady', 'Up 1.2 kg', 'Down 2 kg'], 'change');
  const e = (id: number, date: string, value = 80): Entry => ({ id, date, value, key: 'bodyweight' });
  const rows = [e(2, '2026-12-01'), e(1, '2026-11-01'), e(3, '2026-12-29')];
  is(inRange(rows, 30, '2026-12-29').map((r) => r.id), [2, 3], 'one month');
  is(inRange(rows, null, '2026-12-29').map((r) => r.id), [1, 2, 3], 'all, oldest first');
  is(withQueued(rows, [{ weightKg: 81 }, { weightKg: 79, date: '2026-12-02' }], '2026-12-29').map((r) => [r.id, r.date, r.value]),
    [[1, '2026-11-01', 80], [2, '2026-12-01', 80], [0, '2026-12-02', 79], [0, '2026-12-29', 81]], 'queued over server');
  is(withQueued([], [{ weightKg: 80 }, { weightKg: 82 }], '2027-01-01').map((r) => r.value), [82], 'the last one typed wins');
  const taken = new Set(['2026-12-31', '2027-01-01', '2026-12-30']);
  is(daysInARow(taken, '2027-01-01'), 3, 'across the new year');
  is(daysInARow(taken, '2027-01-02'), 3, 'today still open');
  is(daysInARow(taken, '2027-01-03'), 0, 'a missed day');
  is([rowWords(0), rowWords(1), rowWords(18), rowWords(61)],
    ['Day one starts now', '1 day in a row', '18 days in a row', '60+ days in a row'], 'words');
  is(metricOf('nope').id, 'bodyweight', 'unknown chip');
  return 'health ok';
}

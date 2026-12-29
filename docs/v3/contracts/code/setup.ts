/**
 * Setup's rules: the order of the steps, what each answer looks like, and what is kept on the phone.
 *
 * No React and no network, so all of it can be checked by a script. `use-setup.ts` does the sending.
 *
 * Two things are kept, on purpose apart:
 *  - `reprush_setup_v3:<account id>`: the answers. Private, so squad A's `leaveAccount` clears it.
 *  - `reprush_setup_open`: only which account ids still owe setup. It outlives a log out, or somebody
 *    who logs out at question five would never be asked the rest. The answers come back from the profile.
 *
 * **No mark means setup is not owed.** Only sign-up and an invite set one, so no account from before
 * v3 can be sent here. ponytail: it is per phone, so on a second phone a half-done setup is not asked
 * for. The server's `setup_progress` (contracts/account.md) ends that; the answer shapes already match it.
 */
import { cmToIn, inToCm, kgToLb, lbToKg } from './units';

export type Units = 'metric' | 'imperial';
export interface Answers {
  name?: string;
  exp?: 'never' | 'beginner' | 'intermediate' | 'advanced';
  goal?: 'muscle' | 'strength' | 'fat_loss' | 'health' | 'athletic';
  commit?: true;
  sex?: 'male' | 'female' | 'average';
  height?: { cm: number; units: Units };
  weight?: { kg: number; units: Units };
  age?: { birthDate: string };
  avatar?: string;
  /** `null` is "skipped", which is an answer. A missing key is not. */
  mind?: 'constantly' | 'often' | 'sometimes' | 'rarely' | null;
  /** `[]` is "Nothing, I'm fine". */
  limits?: string[];
  energy?: 'empty' | 'low' | 'ok' | 'high' | null;
  hasplan?: 'yes' | 'no';
  where?: 'big_gym' | 'small_gym' | 'home' | 'outdoors' | 'travelling';
  equip?: string[];
}
export type Question = keyof Answers;
type Moment = 'meet' | 'aboutyou' | 'gotlifter' | 'quote' | 'systems' | 'path';
type After = 'building' | 'explain' | 'streak' | 'medal' | 'hello' | 'tour';
export type StepId = Question | Moment | After;

/** `back` is where the arrow goes, null for no arrow. `pct` is the bar, null for no bar. `local`: the server has no field for it. */
interface Step { id: StepId; q?: true; local?: true; back: StepId | null; pct: number | null }
export const STEPS: readonly Step[] = [
  { id: 'meet', back: null, pct: 4 },
  { id: 'name', q: true, back: 'meet', pct: 8 },
  { id: 'exp', q: true, back: 'name', pct: 12 },
  { id: 'goal', q: true, back: 'exp', pct: 16 },
  { id: 'commit', q: true, local: true, back: 'goal', pct: 20 },
  { id: 'sex', q: true, back: 'goal', pct: 24 },
  { id: 'height', q: true, back: 'sex', pct: 28 },
  { id: 'weight', q: true, back: 'height', pct: 32 },
  { id: 'age', q: true, back: 'weight', pct: 36 },
  { id: 'aboutyou', back: null, pct: null },
  { id: 'avatar', q: true, back: 'age', pct: 42 },
  { id: 'gotlifter', back: null, pct: null },
  { id: 'mind', q: true, local: true, back: 'avatar', pct: 48 },
  { id: 'limits', q: true, back: 'mind', pct: 52 },
  { id: 'energy', q: true, local: true, back: 'limits', pct: 56 },
  { id: 'quote', back: 'energy', pct: 60 },
  { id: 'systems', back: null, pct: null },
  { id: 'path', back: null, pct: null },
  { id: 'hasplan', q: true, local: true, back: 'quote', pct: 66 },
  { id: 'where', q: true, back: 'hasplan', pct: 70 },
  { id: 'equip', q: true, back: 'where', pct: 76 },
  { id: 'building', back: null, pct: null },
  { id: 'explain', back: null, pct: null },
  { id: 'streak', back: null, pct: null },
  { id: 'medal', back: null, pct: null },
  { id: 'hello', back: null, pct: null },
  { id: 'tour', back: null, pct: null },
];
const at = (id: StepId) => STEPS.findIndex((s) => s.id === id);
export const stepOf = (id: string | null): Step | null => STEPS.find((s) => s.id === id) ?? null;
export const nextStep = (id: StepId): StepId => STEPS[Math.min(at(id) + 1, STEPS.length - 1)].id;
export const hrefOf = (id: StepId) => (id === 'tour' ? '/home?tour' : `/welcome?setup=${id}`);

// ─── Where somebody is ───────────────────────────────────────────────────────

/** `open`: questions left. `tour`: saved, only the explainers left. Null: nothing owed. */
export type Status = 'open' | 'tour' | null;

/**
 * The step to continue at. A `local` question with a later answer after it counts as done: answers
 * rebuilt from the profile lack those, and nobody should be asked to shake hands again at question nine.
 */
export function resumeAt(status: Status, a: Answers): StepId | null {
  if (status === null) return null;
  if (status === 'tour') return 'explain';
  const asked = STEPS.filter((s) => s.q);
  const has = (s: Step) => a[s.id as Question] !== undefined;
  const last = asked.reduce((n, s, i) => (has(s) ? i : n), -1);
  const open = asked.find((s, i) => !has(s) && !(s.local && i < last));
  if (!open) return 'building';
  return open.id === 'name' ? 'meet' : open.id;
}

/** May this address be opened? Going back always may, jumping ahead never. */
export function allowed(id: StepId, status: Status, a: Answers): boolean {
  if (status === null) return false;
  if (status === 'tour') return at(id) >= at('explain');
  const stop = resumeAt(status, a) as StepId;
  return at(id) <= Math.max(at(stop), at('name'));
}

// ─── To and from the profile ─────────────────────────────────────────────────

/** The name sign-up sends, because today's server insists on one. Never shown: it counts as "no name yet". */
export const NO_NAME = 'Lifter';

/** The body of one `PATCH /profile` for these questions. Empty when none has a field on the server. */
export function toPatch(a: Answers, which: Question[]): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const q of which) {
    if (q === 'name' && a.name) p.name = a.name;
    if (q === 'exp') p.experience = a.exp;
    if (q === 'goal') p.goal = a.goal;
    // Today's server ignores 'average' without an error and scores the account as male. Send it anyway: it starts to count the day D's part lands.
    if (q === 'sex') p.sex = a.sex;
    if (q === 'height' && a.height) { p.heightCm = a.height.cm; p.preferences = { units: a.height.units }; }
    if (q === 'weight' && a.weight) p.weightKg = a.weight.kg;
    if (q === 'age') p.birthDate = a.age?.birthDate;
    if (q === 'avatar') p.avatarId = a.avatar;
    if (q === 'limits') p.limitations = a.limits;
    if (q === 'where') p.trainingLocation = a.where;
    if (q === 'equip') p.equipment = a.equip;
  }
  // The bodyweight screen comes later, so its unit wins.
  if (which.includes('weight') && a.weight) p.preferences = { units: a.weight.units };
  return p;
}

/** What the profile already knows, for somebody whose answers are no longer on this phone. */
export function fromUser(u: Record<string, unknown>): Answers {
  const list = (v: unknown): string[] | undefined => {
    try { const l = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(l) ? l : undefined; } catch { return undefined; }
  };
  let units: Units = 'metric';
  try { if (JSON.parse(String(u.preferences)).units === 'imperial') units = 'imperial'; } catch { /* none saved */ }
  const a: Record<string, unknown> = {
    name: u.name && u.name !== NO_NAME ? u.name : undefined,
    exp: u.experience ?? undefined,
    goal: u.goal ?? undefined,
    sex: u.sex ?? undefined,
    height: u.heightCm ? { cm: Number(u.heightCm), units } : undefined,
    weight: u.weightKg ? { kg: Number(u.weightKg), units } : undefined,
    age: u.birthDate ? { birthDate: String(u.birthDate).slice(0, 10) } : undefined,
    avatar: u.avatarId ?? undefined,
    limits: list(u.limitations),
    where: u.trainingLocation ?? undefined,
    equip: list(u.equipment),
  };
  for (const k of Object.keys(a)) if (a[k] === undefined) delete a[k];
  return a as Answers;
}

// ─── Kept on the phone ───────────────────────────────────────────────────────

/** `unsent`: questions whose answer the server has not confirmed yet. */
export interface Saved { answers: Answers; unsent: Question[] }

const ANSWERS = (id: number) => `reprush_setup_v3:${id}`; // the same spelling as `accountKey` in lib/account.ts
const OPEN = 'reprush_setup_open';
const LATER = 'reprush_setup_later';
/** Storage can be full or switched off. Setup then works until the app closes. */
const memory = new Map<string, string>();

function read<T>(key: string): T | null {
  try { return JSON.parse(memory.get(key) ?? window.localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function write(key: string, value: unknown) {
  const text = JSON.stringify(value);
  try { window.localStorage.setItem(key, text); memory.delete(key); } catch { memory.set(key, text); }
}
function drop(key: string) {
  memory.delete(key);
  try { window.localStorage.removeItem(key); } catch { /* nothing there to remove */ }
}

export const loadSetup = (id: number): Saved | null => read<Saved>(ANSWERS(id));
export const storeSetup = (id: number, s: Saved) => write(ANSWERS(id), s);

const marks = () => read<Record<string, 'open' | 'tour'>>(OPEN) ?? {};
export const setupStatus = (id: number): Status => (typeof window === 'undefined' ? null : marks()[id] ?? null);
/** Right after an account is made. The only way into setup. Safe to repeat. The empty answers mean "just started": see `setupHref`. */
export function openSetup(id: number) {
  if (marks()[id]) return;
  notLater();
  write(OPEN, { ...marks(), [id]: 'open' });
  storeSetup(id, { answers: {}, unsent: [] });
}
/** Does anybody who used this phone still owe setup? For a signed-out visit to a setup address: they need Log in, not the slides. */
export const anyoneOpen = () => Object.keys(marks()).length > 0;
/** Everything is saved. The explainers are left. */
export function finishSetup(id: number) { write(OPEN, { ...marks(), [id]: 'tour' }); }
/** The tour is done or skipped. Nothing about setup stays on the phone. */
export function closeSetup(id: number) {
  const { [id]: _done, ...rest } = marks();
  write(OPEN, rest);
  drop(ANSWERS(id));
}

/** "Go to the app for now". For this account, until the app is opened again, so nobody can be stuck in setup without a signal. */
export function setupLater(id: number) { try { window.sessionStorage.setItem(LATER, `${id}`); } catch { memory.set(LATER, `${id}`); } }
function notLater() { memory.delete(LATER); try { window.sessionStorage.removeItem(LATER); } catch { /* was never stored */ } }
const putOff = (id: number) => {
  try { return (memory.get(LATER) ?? window.sessionStorage.getItem(LATER)) === `${id}`; } catch { return memory.get(LATER) === `${id}`; }
};

/**
 * Where this account has to continue setup, or null when it owes nothing (or put it off).
 * `setup=1` when the answers are gone (a log out): the page rebuilds them from the profile and picks the step.
 */
export function setupHref(id: number): string | null {
  const status = setupStatus(id);
  if (!status || putOff(id)) return null;
  const saved = loadSetup(id);
  return saved ? hrefOf(resumeAt(status, saved.answers) as StepId) : '/welcome?setup=1';
}

/** After a send: what was sent and has not been changed since is no longer waiting. */
export function settle(now: Saved, sent: Saved): Saved {
  const same = (q: Question) => JSON.stringify(now.answers[q]) === JSON.stringify(sent.answers[q]);
  return { ...now, unsent: now.unsent.filter((q) => !(sent.unsent.includes(q) && same(q))) };
}

// ─── Age ─────────────────────────────────────────────────────────────────────

export const MIN_AGE = 13;
const two = (n: number) => String(n).padStart(2, '0');

/** We ask for an age and store a date: the birthday is today, `age` years ago. The phone's own calendar, never UTC. */
export function birthDateFromAge(age: number, now = new Date()): string {
  const y = now.getFullYear() - age;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const day = now.getMonth() === 1 && now.getDate() === 29 && !leap ? 28 : now.getDate();
  return `${y}-${two(now.getMonth() + 1)}-${two(day)}`;
}
export function ageFrom(birthDate: string, now = new Date()): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  const had = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
  return now.getFullYear() - y - (had ? 0 : 1);
}

/** Kept to 1 mm and 10 g, which is finer than an inch or a pound, so switching units comes back to the same number. */
export const heightFromIn = (inches: number) => Math.round(inToCm(inches) * 10) / 10;
export const weightFromLb = (lb: number) => Math.round(lbToKg(lb) * 100) / 100;

// ─── Self-check ──────────────────────────────────────────────────────────────

export const __selfcheck = () => {
  const ok = (cond: boolean, what: string) => { if (!cond) throw new Error(`setup: ${what}`); };
  ok(new Set(STEPS.map((s) => s.id)).size === STEPS.length, 'two steps share an id');
  for (const s of STEPS) ok(!s.back || at(s.back) < at(s.id), `${s.id} goes back to a later step`);

  const full: Answers = {
    name: 'Sam', exp: 'beginner', goal: 'health', commit: true, sex: 'average', height: { cm: 177.8, units: 'imperial' },
    weight: { kg: 81.65, units: 'metric' }, age: { birthDate: '2001-08-07' }, avatar: 'leo', mind: null, limits: [],
    energy: null, hasplan: 'no', where: 'home', equip: ['band'],
  };
  ok(resumeAt(null, full) === null && resumeAt('tour', {}) === 'explain', 'only an open setup asks questions');
  ok(resumeAt('open', {}) === 'meet' && resumeAt('open', full) === 'building', 'first and last');
  ok(resumeAt('open', { name: 'Sam', exp: 'never', goal: 'health' }) === 'commit', 'commit is asked once');
  const { limits: _l, ...noLimits } = full;
  ok(resumeAt('open', noLimits) === 'limits', 'a hole in the middle is asked, and [] is an answer');
  // As if logged out after the avatar: commit is not on the server and must not be asked again, mind must.
  const back = fromUser({ name: 'Sam', experience: 'never', goal: 'health', sex: 'male', heightCm: 180, weightKg: 80, birthDate: '2001-08-07', avatarId: 'leo', limitations: null });
  ok(resumeAt('open', back) === 'mind' && !('limits' in back), 'rebuilt answers continue in the right place');
  ok(resumeAt('open', fromUser({ name: NO_NAME })) === 'meet', 'the stand-in name is not an answer');
  ok(allowed('meet', 'open', full) && allowed('name', 'open', {}) && !allowed('exp', 'open', {}), 'back yes, ahead no');
  ok(allowed('aboutyou', 'open', { ...back, avatar: undefined }) && !allowed('explain', 'open', full), 'moments sit between questions');
  ok(allowed('medal', 'tour', {}) && !allowed('goal', 'tour', full) && !allowed('meet', null, full), 'nothing reopens');

  const every = Object.keys(full) as Question[];
  const p = toPatch(full, every);
  ok(p.heightCm === 177.8 && (p.preferences as { units: string }).units === 'metric' && !('commit' in p), 'the last unit wins, local answers stay here');
  ok(Object.keys(toPatch(full, ['mind', 'energy', 'commit', 'hasplan'])).length === 0, 'nothing to send');
  const sent: Saved = { answers: { goal: 'health', exp: 'never' }, unsent: ['goal', 'exp'] };
  ok(settle({ answers: { goal: 'strength', exp: 'never' }, unsent: ['goal', 'exp'] }, sent).unsent.join() === 'goal', 'an answer changed during a send still waits');

  ok(birthDateFromAge(25, new Date(2028, 1, 29)) === '2003-02-28', '29 February');
  ok(birthDateFromAge(24, new Date(2028, 1, 29)) === '2004-02-29', '29 February to a leap year');
  for (const d of [new Date(2028, 1, 29), new Date(2026, 0, 1, 0, 5), new Date(2026, 11, 31, 23, 55)])
    for (let n = 5; n <= 100; n++) ok(ageFrom(birthDateFromAge(n, d), d) === n, `age ${n} comes back`);
  for (let i = 36; i <= 98; i++) ok(Math.round(cmToIn(heightFromIn(i))) === i, `${i} in drifts`);
  for (let i = 55; i <= 660; i++) ok(Math.round(kgToLb(weightFromLb(i))) === i, `${i} lb drifts`);
  return 'setup ok';
};
__selfcheck();

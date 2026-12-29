/**
 * Every setting there is, its default, and how a stored one is checked
 * (contracts/settings.md). Imports nothing, so Node can run it
 * (tools/checks/prefs.mjs).
 *
 * The defaults mirror the server's. A value that is the wrong type or off its
 * list is left out one by one, so one bad field never resets the others.
 */

/** A list of allowed values: the first is not special, the default is in DEFAULTS. */
const LISTS = {
  units: ['metric', 'imperial'],
  weekStart: ['monday', 'sunday'],
  analysisWindow: ['rolling', 'calendar'],
  bodyMap: ['auto', 'man', 'woman'],
  effort: ['rir', 'rpe', 'off'],
  distance: ['km', 'mi'],
} as const;

export const DEFAULTS = {
  units: 'metric' as (typeof LISTS.units)[number],
  weekStart: 'monday' as (typeof LISTS.weekStart)[number],
  analysisWindow: 'rolling' as (typeof LISTS.analysisWindow)[number],
  bodyMap: 'auto' as (typeof LISTS.bodyMap)[number],
  effort: 'rir' as (typeof LISTS.effort)[number],
  distance: 'km' as (typeof LISTS.distance)[number],
  /** Seconds, 15 to 600. */
  defaultRest: 120,
  lessMotion: false,
  haptics: true,
  sfx: true,
  restAlert: true,
  suggestedWorkouts: true,
  biggerDiscoveryPosts: false,
  /** Read by nothing once the new finish screen lands. */
  autoShare: false,
  postWorkouts: true,
  privateProfile: false,
  hideBodyweight: true,
  showTrainingNow: true,
  allowTags: true,
  notifyWorkout: true,
  notifyStreak: true,
  notifyRank: true,
  notifyPassed: true,
  notifySocial: false,
  notifyNews: false,
  autoRest: true,
  nextAdvancesSet: true,
  showRankStrip: true,
  copyLastNumbers: false,
};

export type Prefs = typeof DEFAULTS;

/** The names the server stores today. It drops every other one without saying so. */
export const ON_SERVER: (keyof Prefs)[] = [
  'units', 'weekStart', 'analysisWindow', 'suggestedWorkouts', 'biggerDiscoveryPosts', 'autoShare',
  'haptics', 'sfx', 'restAlert',
];

const fits = (name: keyof Prefs, value: unknown) => {
  if (name in LISTS) return (LISTS[name as keyof typeof LISTS] as readonly unknown[]).includes(value);
  if (name === 'defaultRest') return typeof value === 'number' && value >= 15 && value <= 600;
  return typeof value === typeof DEFAULTS[name];
};

/** An object from an object or from its JSON; anything else is empty. */
const object = (v: unknown): Record<string, unknown> => {
  let got = v;
  try { if (typeof got === 'string') got = JSON.parse(got); } catch { return {}; }
  return got && typeof got === 'object' && !Array.isArray(got) ? (got as Record<string, unknown>) : {};
};

/** Defaults, then what the account says, then what only this phone knows. */
export function prefsOf(user: unknown, phone?: unknown): Prefs {
  const who = object(user);
  const out: Record<string, unknown> = { ...DEFAULTS, notifyWorkout: who.remindWorkouts !== false };
  for (const layer of [object(who.preferences), object(phone)]) {
    for (const [name, value] of Object.entries(layer)) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, name) && fits(name as keyof Prefs, value)) out[name] = value;
    }
  }
  return out as Prefs;
}

// ── self-check ──────────────────────────────────────────────────────
export const __selfcheck = () => {
  const ok = (v: unknown, m: string) => { if (!v) throw new Error(`prefs: ${m}`); };
  ok(prefsOf(null).units === 'metric' && prefsOf(null).defaultRest === 120, 'no user gives the defaults');
  ok(prefsOf({ preferences: '{"units":"imperial"}' }).units === 'imperial', 'a JSON string is read');
  ok(prefsOf({ preferences: { units: 'imperial' } }).units === 'imperial', 'an object is read');
  ok(prefsOf({ preferences: '{not json' }).units === 'metric', 'broken JSON gives the defaults');
  ok(prefsOf({ preferences: { units: 'stone', haptics: 'yes', sfx: false } }).units === 'metric', 'a value off the list is left out');
  ok(prefsOf({ preferences: { haptics: 'yes', sfx: false } }).haptics === true, 'a wrong type is left out');
  ok(prefsOf({ preferences: { haptics: 'yes', sfx: false } }).sfx === false, 'its neighbours stay');
  for (const [sent, got] of [[14, 120], [15, 15], [600, 600], [601, 120], ['90', 120], [NaN, 120]] as const) {
    ok(prefsOf({ preferences: { defaultRest: sent } }).defaultRest === got, `defaultRest ${String(sent)}`);
  }
  ok(prefsOf({ remindWorkouts: false }).notifyWorkout === false, 'the old reminder column is followed');
  ok(prefsOf({ preferences: { units: 'imperial' } }, { units: 'metric' }).units === 'metric', 'the phone wins');
  ok(!('nonsense' in prefsOf({ preferences: { nonsense: 1, toString: 2 } })), 'an unknown name is dropped');
  return 'prefs ok';
};

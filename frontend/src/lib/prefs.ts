'use client';
/**
 * The one place a screen reads and changes a setting. A change shows everywhere
 * at once and is then saved; if saving fails, the old value comes back and the
 * caller gets words to show, so a switch can simply pass them to `toast`.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { dropMine, readMine } from './account';
import { profileApi } from './api/profile';
import { cachePref, getPrefs, hold, release } from './feedback';
import { DEFAULTS, type Prefs } from './prefs-shape';

export type { Prefs } from './prefs-shape';

const EVENTS = ['reprush:prefs', 'storage'];
const subscribe = (changed: () => void) => {
  EVENTS.forEach((e) => window.addEventListener(e, changed));
  return () => EVENTS.forEach((e) => window.removeEventListener(e, changed));
};

/** Saves go one after another, so on, off, on ends on. */
let line: Promise<unknown> = Promise.resolve();
const turns: Partial<Record<keyof Prefs, number>> = {};

function words(err: any): string {
  const said = err?.response?.data?.message;
  if (typeof said === 'string') return said;
  if (!err?.response) return "No signal, so that didn't change. Try again when you're back online.";
  return "That didn't save. Try again.";
}

export function setPref<K extends keyof Prefs>(name: K, value: Prefs[K]): Promise<void> {
  const before = getPrefs()[name];
  const turn = (turns[name] = (turns[name] ?? 0) + 1);
  hold(name, value);
  cachePref(name, value);
  const job = line.then(() => profileApi.savePreference(name, value));
  line = job.catch(() => {});
  return job.then(
    () => { if (turns[name] === turn) release(name); },
    (err) => {
      // Only when nobody has changed it since: a newer choice stands.
      if (turns[name] === turn) {
        cachePref(name, before);
        release(name);
      }
      throw new Error(words(err));
    },
  );
}

export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, getPrefs, () => DEFAULTS);
  const set = useCallback(<K extends keyof Prefs>(name: K, value: Prefs[K]) => setPref(name, value), []);
  return { prefs, set };
}

const OLD_SWITCHES = 'reprush_tracker_settings_v1';

/** The old live workout kept three switches of its own. Move them over, once. */
export function adoptTrackerSettings() {
  const old = readMine<Record<string, unknown> | null>(OLD_SWITCHES, null);
  if (!old) return;
  (['autoRest', 'nextAdvancesSet', 'showRankStrip'] as const).forEach((name) => {
    const value = old[name];
    if (typeof value === 'boolean') cachePref(name, value);
  });
  dropMine(OLD_SWITCHES);
}

/** Which figure the body map draws. `auto` follows the profile. */
export const bodyFigure = (prefs: Prefs, user?: { sex?: string | null } | null): 'man' | 'woman' =>
  prefs.bodyMap === 'auto' ? (user?.sex === 'female' ? 'woman' : 'man') : prefs.bodyMap;

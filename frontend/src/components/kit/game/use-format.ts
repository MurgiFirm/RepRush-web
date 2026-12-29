'use client';
/**
 * The person's units, live (docs/v3/contracts/kit.md, `useFormat`).
 *
 * Load-bearing: the server cannot read the setting, so the first paint is always
 * metric and React swaps after it. A change in Settings (`reprush:prefs`) or in
 * another tab (`storage`) redraws every weight at once.
 */
import { useSyncExternalStore } from 'react';
import { getPrefs } from '@/lib/feedback';
import { formats, type Formats } from './format';

const EVENTS = ['reprush:prefs', 'storage'];
function subscribe(changed: () => void) {
  EVENTS.forEach((e) => window.addEventListener(e, changed));
  return () => EVENTS.forEach((e) => window.removeEventListener(e, changed));
}

export function useFormat(): Formats {
  return formats(useSyncExternalStore(subscribe, () => getPrefs().units, () => 'metric' as const));
}

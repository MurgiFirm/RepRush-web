/**
 * What has been typed or set, kept while the app runs, so it is still there when you come back and
 * the name you give is the name the next screens use.
 *
 * shortcut: memory only, gone on restart. Saving to the server comes with the backend work.
 */
import { useSyncExternalStore } from 'react';

const values = new Map<string, unknown>();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function useValue<T>(key: string, initial: T): [T, (v: T) => void] {
  const value = useSyncExternalStore(subscribe, () => (values.has(key) ? (values.get(key) as T) : initial), () => initial);
  return [value, (v: T) => { values.set(key, v); listeners.forEach((f) => f()); }];
}

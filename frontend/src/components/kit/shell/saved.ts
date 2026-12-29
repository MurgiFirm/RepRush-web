/**
 * The only storage the shell touches: the last answer per screen, per account,
 * and whether the login has gone.
 *
 * shortcut: P1-A6 replaces these bodies with `lib/account.ts`; the names stay.
 * Load-bearing: nothing here may throw. Storage can be switched off or full, and
 * a cache that cannot be written is only a slower screen (case 104).
 */
import { getToken } from '@/lib/token';

/** The id of the cached profile, or null when nobody is known on this phone. */
export function accountId(): number | string | null {
  try {
    return JSON.parse(window.localStorage.getItem('reprush_user_v1') ?? 'null')?.id ?? null;
  } catch {
    return null;
  }
}

const slot = (key: string, id: number | string) => `reprush_load_v1/${key}:${id}`;

/** This account's saved value, or undefined. */
export function readSaved<T>(key: string): T | undefined {
  const id = accountId();
  if (id === null) return undefined;
  try {
    const raw = window.localStorage.getItem(slot(key, id));
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

/** Does nothing when there is no account id; a full phone is ignored. */
export function writeSaved(key: string, value: unknown): void {
  const id = accountId();
  if (id === null) return;
  try {
    window.localStorage.setItem(slot(key, id), JSON.stringify(value));
  } catch {
    /* only a cache */
  }
}

/** A profile is remembered but the login token is not: the app must ask to log in again. */
export function loginGone(): boolean {
  try {
    return accountId() !== null && !getToken();
  } catch {
    return false;
  }
}

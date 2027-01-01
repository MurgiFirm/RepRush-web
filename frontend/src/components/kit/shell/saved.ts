/**
 * The only storage the shell touches: the last answer per screen, per account,
 * and whether the login has gone.
 *
 * Why it goes through `lib/account`: a saved answer is private, so it is named
 * after its owner and leaves with them at log out.
 * Load-bearing: nothing here may throw. Storage can be switched off or full, and
 * a cache that cannot be written is only a slower screen (case 104).
 */
import { account, getToken, readMine, writeMine } from '@/lib/account';

/** The account this page belongs to, or null when nobody is known on this phone. */
export const accountId = (): string | null => account();

const slot = (key: string) => `reprush_load_v1/${key}`;

/** This account's saved value, or undefined. */
export const readSaved = <T>(key: string): T | undefined => readMine<T | undefined>(slot(key), undefined);

/** Does nothing when there is no account; a full phone is ignored. */
export function writeSaved(key: string, value: unknown): void {
  if (account()) writeMine(slot(key), value);
}

/** An account is remembered but its login token is not: the app must ask to log in again. */
export function loginGone(): boolean {
  try {
    return account() !== null && !getToken();
  } catch {
    return false;
  }
}

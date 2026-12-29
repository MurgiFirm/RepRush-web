/**
 * One sample store for each login.
 *
 * Why this exists: samples live in module memory and signing out does not reload
 * the page, so the next person on the phone would be shown the last one's goals,
 * reminder and collected quests.
 */
import { getToken } from '../token';

/** A getter for the signed-in login's own copy, made by `make` the first time it is asked for. */
export function perAccount<T>(make: () => T): () => T {
  const copies = new Map<string | null, T>();
  // ponytail: keyed by the token, so signing in again starts afresh. The server will own all of this.
  return () => {
    const who = getToken();
    if (!copies.has(who)) copies.set(who, make());
    return copies.get(who)!;
  };
}

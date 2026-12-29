/**
 * The last few things searched for, per box and per account: who someone looked
 * up is theirs, and must not show to the next person on the phone.
 */
import { account, readMine, writeMine } from '@/lib/account';

const KEY = 'reprush_recent/';
const KEEP = 5;

export function readRecent(name: string): string[] {
  const list = readMine<unknown>(KEY + name, []);
  return Array.isArray(list) ? list.filter((w): w is string => typeof w === 'string').slice(0, KEEP) : [];
}

/** Newest first, no repeats. Returns what is now kept. */
export function addRecent(name: string, words: string): string[] {
  const same = words.toLowerCase();
  const list = [words, ...readRecent(name).filter((w) => w.toLowerCase() !== same)].slice(0, KEEP);
  if (account()) writeMine(KEY + name, list);
  return list;
}

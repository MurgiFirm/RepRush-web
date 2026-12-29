/**
 * The last few things searched for, per box.
 *
 * ponytail: kept on this phone for everyone who signs in here. P1-A6 moves it to
 * per-account storage, which is why all access goes through these two.
 */
const KEY = 'reprush_recent/';
const KEEP = 5;

export function readRecent(name: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY + name) ?? '[]');
    return Array.isArray(list) ? list.filter((w) => typeof w === 'string').slice(0, KEEP) : [];
  } catch {
    return [];
  }
}

/** Newest first, no repeats. Returns what is now kept. */
export function addRecent(name: string, words: string): string[] {
  const same = words.toLowerCase();
  const list = [words, ...readRecent(name).filter((w) => w.toLowerCase() !== same)].slice(0, KEEP);
  try {
    localStorage.setItem(KEY + name, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the search still ran */
  }
  return list;
}

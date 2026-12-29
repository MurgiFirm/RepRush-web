/**
 * A list of more than 20: the first page through `useLoad`, later pages added under it.
 *
 * Loaded pages stay in memory for 10 minutes, so after Back every row is there on the first paint
 * and the browser can find the old place again.
 */
'use client';
import { useEffect, useRef, useState } from 'react';
import { useLoad } from '@/components/kit/shell/load';
import { getToken } from './account';

type Loaded<T> = ReturnType<typeof useLoad<T>>;

type Id = string | number;
type Entry<R> = { at: number; first: R[]; more: R[]; next: string | null };
const lists = new Map<string, Entry<unknown>>();
const watchers = new Set<() => void>();
const changed = () => watchers.forEach((w) => w());
const KEEP_MS = 10 * 60_000;

/** First-come wins, so a fresh first page beats an older later one. */
function unique<R>(rows: R[], id: (r: R) => Id): R[] {
  const seen = new Set<Id>();
  return rows.filter((r) => !seen.has(id(r)) && !!seen.add(id(r)));
}

/**
 * The list after the first page was fetched again. Rows that new ones pushed off the end of the old
 * first page are kept, because the later pages start after them.
 */
function refresh<R>(old: Entry<R> | undefined, rows: R[], next: string | null, id: (r: R) => Id, now: number): Entry<R> {
  if (!old || !old.more.length) return { at: now, first: rows, more: [], next };
  const fresh = new Set(rows.map(id));
  let lastShared = -1;
  old.first.forEach((r, i) => { if (fresh.has(id(r))) lastShared = i; });
  // Nothing in common: a different list altogether, so start again.
  if (lastShared < 0) return { at: now, first: rows, more: [], next };
  return { at: now, first: rows, more: unique([...old.first.slice(lastShared + 1), ...old.more], id), next: old.next };
}

export function usePaged<P, R>(
  key: string,
  get: (cursor?: string) => Promise<{ data: P }>,
  pick: (p: P) => { rows: R[]; next: string | null },
  id: (r: R) => Id,
): { first: Loaded<P>; rows: R[]; more: boolean; loadMore: () => Promise<void>; change: (id: Id, f: (r: R) => R | null) => void } {
  const full = `${getToken() ?? ''}|${key}`;
  const held = lists.get(full);
  if (held && Date.now() - held.at > KEEP_MS) lists.delete(full);
  const first = useLoad<P>(key, () => get());
  const [, redraw] = useState(0);
  useEffect(() => {
    const w = () => redraw((n) => n + 1);
    watchers.add(w);
    return () => { watchers.delete(w); };
  }, []);

  useEffect(() => {
    if (first.data === undefined || (first.stale && lists.has(full))) return;
    const { rows, next } = pick(first.data);
    lists.set(full, refresh(lists.get(full) as Entry<R> | undefined, rows, next, id, Date.now()) as Entry<unknown>);
    changed();
    // `pick` and `id` are new on every render; only new data matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, first.data]);

  const entry = lists.get(full) as Entry<R> | undefined;
  const fallback = !entry && first.data !== undefined ? pick(first.data) : null;
  const rows = entry ? unique([...entry.first, ...entry.more], id) : fallback?.rows ?? [];
  const next = entry ? entry.next : fallback?.next ?? null;

  const busy = useRef(false);
  const loadMore = async () => {
    const now = lists.get(full) as Entry<R> | undefined;
    if (busy.current || !now?.next) return;
    busy.current = true;
    try {
      const page = pick((await get(now.next)).data);
      const latest = lists.get(full) as Entry<R> | undefined;
      if (!latest) return;
      lists.set(full, { ...latest, at: Date.now(), more: unique([...latest.more, ...page.rows], id), next: page.next } as Entry<unknown>);
      changed();
    } finally {
      busy.current = false;
    }
  };

  const change = (target: Id, f: (r: R) => R | null) => {
    const now = lists.get(full) as Entry<R> | undefined;
    if (!now) return;
    const apply = (list: R[]) => list.flatMap((r) => {
      if (id(r) !== target) return [r];
      const out = f(r);
      return out === null ? [] : [out];
    });
    lists.set(full, { ...now, first: apply(now.first), more: apply(now.more) } as Entry<unknown>);
    changed();
  };

  return { first, rows, more: next !== null, loadMore, change };
}

export function __selfcheck(): string {
  const id = (r: number) => r;
  const check = (got: unknown, want: unknown, msg: string) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`use-paged: ${msg}, got ${JSON.stringify(got)}`);
  };
  check(unique([1, 2, 1, 3], id), [1, 2, 3], 'rows are unique');
  check(refresh(undefined, [1, 2], 'a', id, 0), { at: 0, first: [1, 2], more: [], next: 'a' }, 'a new list');
  const two = { at: 0, first: [3, 2, 1], more: [0, -1], next: 'b' };
  check(refresh(two, [4, 3, 2], 'x', id, 1), { at: 1, first: [4, 3, 2], more: [1, 0, -1], next: 'b' }, 'a row pushed off page one stays');
  check(refresh(two, [3, 1], 'x', id, 1).more, [0, -1], 'a row deleted from the middle goes');
  check(refresh(two, [9, 8], 'x', id, 1), { at: 1, first: [9, 8], more: [], next: 'x' }, 'nothing in common starts again');
  check(refresh({ ...two, more: [] }, [3], null, id, 1).next, null, 'one page takes the new cursor');
  return 'use-paged ok';
}

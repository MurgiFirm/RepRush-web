'use client';
/**
 * Every lift there is to choose from: the catalogue and the person's own.
 *
 * Why the catalogue is kept by hand and not by `useLoad`: it is 350 KB, the same
 * for everybody and only changes with a deploy, so it is stored once for the
 * phone and asked for once each time the app starts.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLoad } from '@/components/kit';
import { exercisesApi } from '@/lib/api/exercises';
import { ranksApi } from '@/lib/api/ranks';
import { routinesApi } from '@/lib/api/routines';
import type { Rank } from '@/lib/ranks';
import type { Lift } from './match';

export { EQUIPMENT_LABEL, findLifts, matches, type Lift } from './match';

const KEY = 'reprush_catalog_v1';
let catalog: Lift[] | undefined;
let asked: Promise<void> | null = null;
let failed: string | undefined;
const subs = new Set<() => void>();
const tell = () => subs.forEach((s) => s());

function saved(): Lift[] | undefined {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(list) && list.length ? list : undefined;
  } catch {
    return undefined;
  }
}

function fetchCatalog(again = false): Promise<void> {
  if (asked && !again) return asked;
  asked = exercisesApi.catalog().then(
    (r) => {
      catalog = r.data;
      failed = undefined;
      try {
        localStorage.setItem(KEY, JSON.stringify(r.data));
      } catch {
        /* no room: it is asked for again next time */
      }
      tell();
    },
    () => {
      asked = null; // try again when somebody next asks
      failed = 'Could not reach RepRush.';
      tell();
    },
  );
  return asked;
}

/** Every lift by id, for code outside React. Own lifts that can't be asked for are simply missing. */
export async function allLifts(): Promise<Record<string, Lift>> {
  catalog ??= saved();
  const [own] = await Promise.all([
    routinesApi.exercises().then((r) => r.data as Lift[], () => []),
    catalog ? undefined : fetchCatalog(),
  ]);
  return Object.fromEntries([...(catalog ?? []), ...own.map((l) => ({ ...l, own: true }))].map((l) => [l.id, l]));
}

export function useLifts(): { list?: Lift[]; byId: Record<string, Lift>; error?: string; reload(): Promise<void> } {
  const [, setTick] = useState(0);
  useEffect(() => {
    const changed = () => setTick((n) => n + 1);
    subs.add(changed);
    catalog ??= saved();
    changed();
    void fetchCatalog();
    return () => {
      subs.delete(changed);
    };
  }, []);

  const own = useLoad<Lift[]>('lifts/own', () => routinesApi.exercises());
  const list = useMemo(
    () => (catalog ? [...(own.data ?? []).map((l) => ({ ...l, own: true })), ...catalog] : undefined),
    // `catalog` is module state: the tick above is what redraws.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog, own.data],
  );
  const byId = useMemo(() => Object.fromEntries((list ?? []).map((l) => [l.id, l])), [list]);
  const { reload: reloadOwn } = own;
  const reload = useCallback(async () => {
    await Promise.all([fetchCatalog(true), reloadOwn()]);
  }, [reloadOwn]);

  return { list, byId, error: list ? undefined : failed, reload };
}

/** The person's ranked lifts: rank, and working sets logged. */
export function useMyLifts(): Record<string, { rank: Rank; sets: number }> {
  const { data } = useLoad<{ exerciseId: string; rank: Rank; sets: number }[]>('ranks/exercises', () => ranksApi.exercises());
  return useMemo(() => Object.fromEntries((data ?? []).map((e) => [e.exerciseId, { rank: e.rank, sets: e.sets }])), [data]);
}

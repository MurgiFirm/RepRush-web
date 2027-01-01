'use client';
/**
 * One measurement's entries, ready to draw: both sides of a limb together, and
 * for bodyweight the entries this phone has not sent yet on top of the server's.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useLoad } from '@/components/kit';
import { profileApi } from '@/lib/api';
import { withQueued, type Entry, type Metric } from '@/lib/health';
import { localDay } from '@/lib/local-day';
import { getQueue, subscribe } from '@/lib/offline/core';

type Row = { id: number; value: number; date: string };
type Queued = { id: string; kind: string; weightKg: number; date?: string };

const queued = () => getQueue<Queued>().filter((op) => op.kind === 'bodyWeight');
/** A string, so React only redraws when the queue's bodyweights really change. */
const snapshot = () => JSON.stringify(queued().map((q) => [q.id, q.weightKg, q.date]));

export function useEntries(metric: Metric) {
  const from = useLoad<Entry[]>(`health/${metric.id}`, async () => {
    const parts = await Promise.all(metric.keys.map((key) => profileApi.health(key)));
    return { data: parts.flatMap((res, i) => (res.data as Row[]).map((r) => ({ ...r, key: metric.keys[i] }))) };
  });
  const waiting = useSyncExternalStore(subscribe, snapshot, () => '[]');
  const { reload } = from;
  // Something left the queue: the server has it now.
  useEffect(() => {
    if (metric.id === 'bodyweight') void reload();
  }, [waiting, metric.id, reload]);

  let entries = from.data && [...from.data].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
  // With no signal and nothing saved yet, what is waiting is still worth showing.
  if (metric.id === 'bodyweight' && waiting !== '[]') entries = withQueued(entries ?? [], queued(), localDay());
  return { entries, error: from.error, reload: from.reload };
}

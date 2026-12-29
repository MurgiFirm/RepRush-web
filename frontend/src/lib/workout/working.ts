/**
 * The working copy of a running workout: everything that is not a ticked set
 * (the plan as edited, what is typed but not ticked, the note). One record per
 * workout, `reprush_working_copy_v1/<sessionId>`, under its owner's name.
 *
 * Every change is read from storage, edited and written at once. A copy held in
 * React state is never written back (another tab may have changed it), and
 * nothing is delayed: a phone kills an app without warning.
 *
 * ponytail: the server has no way to take an edited plan yet, so it lives on
 * this phone only. Another phone gets the plan the workout started with, plus
 * every set.
 */
import { dropMine, readMine } from '../account';
import { getIdMap, resolveSessionId, write } from '../offline/core';
import { ensureUids } from './plan';
import type { WorkingCopy } from './types';

const KEY = 'reprush_working_copy_v1/';

type Listener = () => void;
const listeners = new Set<Listener>();
const tell = () => listeners.forEach((l) => { try { l(); } catch { /* one bad listener must not stop the rest */ } });

/** A workout started offline has two ids: the temporary one and, after the sync, the server's. */
function twins(id: number): number[] {
  if (id < 0) return Array.from(new Set([id, resolveSessionId(id)]));
  const map = getIdMap();
  return [id, ...Object.keys(map).filter((temp) => map[temp] === id).map(Number)];
}

function find(sessionId: number): { at: number; copy: WorkingCopy } | null {
  for (const at of twins(sessionId)) {
    const copy = readMine<WorkingCopy | null>(KEY + at, null);
    // Another version or broken JSON is not ours to read.
    if (copy?.v === 1 && Array.isArray(copy.plan?.exercises)) return { at, copy };
  }
  return null;
}

/** The stored copy, or null. Tries the temporary or real twin of the id too. */
export const loadWorking = (sessionId: number): WorkingCopy | null => find(sessionId)?.copy ?? null;

/** The stored copy, else one made from the plan the workout started with. */
export function openWorking(sessionId: number, plan: unknown, notes = ''): WorkingCopy {
  const have = loadWorking(sessionId);
  if (have) return have;
  const copy: WorkingCopy = {
    v: 1, sessionId, plan: ensureUids(plan), drafts: {}, focus: null, notes, notesAt: 0, tab: '', at: Date.now(),
  };
  write(KEY + sessionId, copy);
  tell();
  return copy;
}

/**
 * Edit the stored copy and write it at once. An edit that returns what it was
 * given writes nothing. False when there is no copy, or the phone had no room.
 */
export function change(sessionId: number, edit: (c: WorkingCopy) => WorkingCopy): boolean {
  const found = find(sessionId);
  if (!found) return false;
  const next = edit(found.copy);
  if (next === found.copy) return true;
  const ok = write(KEY + found.at, { ...next, at: Date.now() });
  tell();
  return ok;
}

export function dropWorking(sessionId: number): void {
  twins(sessionId).forEach((id) => dropMine(KEY + id));
  tell();
}

/** The server named the workout. Called before the id map is written, so the copy is always findable. */
export function moveWorking(temp: number, real: number): void {
  const copy = readMine<WorkingCopy | null>(KEY + temp, null);
  if (!copy) return;
  // No room for the new one: keep the old, which `loadWorking` still finds.
  if (write(KEY + real, { ...copy, sessionId: real })) dropMine(KEY + temp);
  tell();
}

/** Called after every change to a working copy, also one made in another tab. */
export function subscribeWorking(fn: Listener): () => void {
  listeners.add(fn);
  const other = (e: StorageEvent) => { if (!e.key || e.key.startsWith(KEY)) fn(); };
  window.addEventListener('storage', other);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', other);
  };
}

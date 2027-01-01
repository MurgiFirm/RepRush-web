/**
 * Is there a workout still open, and how to get back into it. Asked before a
 * new one starts, so nobody ends up with two (edge case 6).
 */
import { workoutsApi } from '../api';
import { getActiveSession, setActiveSession } from '../active-session';
import { cacheSession, getCachedSession, materializeSets } from '../offline/workout';
import { getQueue, resolveSessionId } from '../offline/core';
import { openWorking } from './working';

export interface Unfinished {
  id: number;
  title: string;
  startedAt: string;
  sets: number;
  lastSetAt: string | null;
  /** True when this phone is the one that was doing it. */
  here: boolean;
}

/** A server that says nothing for this long is treated as having nothing open. */
const WAIT_MS = 1500;

/** Already on its way to being finished or thrown away. */
const closing = (id: number) =>
  getQueue<{ id: string; kind: string; sessionId?: number }>().some((op) =>
    (op.kind === 'completeSession' || op.kind === 'binSession') && resolveSessionId(op.sessionId!) === resolveSessionId(id));

/** This phone's own first, without asking anyone; else what the server says. */
export async function findUnfinished(): Promise<Unfinished | null> {
  const active = getActiveSession();
  if (active && !closing(active.id)) {
    const sets = materializeSets(active.id);
    const last = Math.max(0, ...sets.map((s) => s.loggedAt ?? 0));
    return {
      id: resolveSessionId(active.id), title: active.title, startedAt: active.startedAt, sets: sets.length,
      lastSetAt: last ? new Date(last).toISOString() : null, here: true,
    };
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<null>((done) => { timer = setTimeout(() => done(null), WAIT_MS); });
    const answer = await Promise.race([workoutsApi.active(), late]);
    const s = answer?.data.session;
    if (!s || closing(s.id) || getCachedSession(s.id)?.completedAt) return null;
    return { id: s.id, title: s.workoutType, startedAt: s.startedAt, sets: s.sets, lastSetAt: s.lastSetAt, here: false };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Puts the workout on this phone and gives the id to open. Rejects when nothing is known about it. */
export async function openUnfinished(id: number): Promise<number> {
  const sid = resolveSessionId(id);
  if (sid > 0) {
    try {
      cacheSession(sid, (await workoutsApi.getSession(sid)).data);
    } catch (err) {
      if (!getCachedSession(sid)) throw err;
    }
  }
  const cached = getCachedSession(sid);
  if (!cached) throw new Error('that workout is not there any more');
  openWorking(sid, cached.plan, cached.notes);
  setActiveSession({ id: sid, title: cached.workoutType || 'Workout', startedAt: cached.startedAt ?? new Date().toISOString() });
  return sid;
}

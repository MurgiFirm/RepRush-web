/**
 * Workout writes and the cached session the UI renders them over.
 *
 * Reads render from a cached server snapshot with the pending writes applied on
 * top, so the UI looks identical online and offline. These four queue functions
 * are the only way a session starts, gets a set, loses one or completes.
 */
import { workoutsApi } from '../api';
import { sameAccount } from '../account';
import { remapActiveSession, setActiveSession } from '../active-session';
import {
  enqueue, getIdMap, getQueue, read, Refused, registerOp, removeOps, resolveSessionId, setIdMap, uid, write,
} from './core';

const SESSION_KEY = 'reprush_session_cache_v1';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CachedSet {
  id?: number;        // server id, once synced
  localId: string;    // stable client id, always present
  exerciseName: string;
  /** Catalog id. Ranks and recovery key off this, so v2 always sends it. */
  exerciseId?: string;
  setNumber: number;
  actualReps: number;
  weightKg: number;
  targetReps?: number;
  isWarmup?: boolean;
  rpe?: number;
  pending?: boolean;  // not yet acknowledged by the server
}

/** What the finish flow collects (SPEC §5.3), replayed with the completion. */
export interface FinishPayload {
  notes?: string;
  caption?: string;
  tracked?: boolean;
  privacy?: 'private' | 'friends' | 'discovery';
}

type StartSessionOp = {
  id: string;
  kind: 'startSession';
  tempSessionId: number;
  workoutType: string;
  workoutPlanId?: number;
  plan?: unknown;
  /** Stamps the routine's `lastUsedAt` so a split rotates on its own. */
  routineId?: number;
};
type LogSetOp = { id: string; kind: 'logSet'; sessionId: number; localId: string; payload: Record<string, unknown> };
/** `localId` when the set was un-ticked before its server id was known. */
type DeleteSetOp = { id: string; kind: 'deleteSet'; sessionId: number; setId?: number; localId?: string };
type CompleteSessionOp = { id: string; kind: 'completeSession'; sessionId: number; finish?: FinishPayload };
type WorkoutOp = StartSessionOp | LogSetOp | DeleteSetOp | CompleteSessionOp;

// ─── Session cache ───────────────────────────────────────────────────────────

interface CachedSession {
  id: number;
  workoutType?: string;
  workoutPlanId?: number;
  startedAt?: string;
  completedAt?: string | null;
  /** The generated plan the user is working from. Parsed, not the JSON string. */
  plan?: unknown;
  notes?: string;
  sets: CachedSet[];
}

/** The server stores the plan as a JSON string; the UI wants the object. */
const parsePlan = (v: unknown) => {
  if (!v) return undefined;
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
};

const getCache = (): Record<string, CachedSession> => read(SESSION_KEY, {});
const setCache = (c: Record<string, CachedSession>) => write(SESSION_KEY, c);

export function cacheSession(sessionId: number, data: any) {
  // Not a workout: a login page read as one would wipe the sets we hold.
  if (!Array.isArray(data?.sets)) return;
  const c = getCache();
  // A set keeps the id the page knows it by, so a queued un-tick still finds it.
  const known = new Map((c[String(sessionId)]?.sets ?? []).map((s) => [s.id, s.localId]));
  c[String(sessionId)] = {
    id: sessionId,
    workoutType: data?.workoutType,
    workoutPlanId: data?.workoutPlanId,
    startedAt: data?.startedAt,
    completedAt: data?.completedAt ?? null,
    // Never overwrite a locally-held plan with nothing: a session started
    // offline has its plan only here until the outbox drains.
    plan: parsePlan(data?.plan) ?? c[String(sessionId)]?.plan,
    notes: data?.notes ?? c[String(sessionId)]?.notes,
    sets: data.sets.map((s: any) => ({
      id: s.id,
      localId: known.get(s.id) ?? `srv-${s.id}`,
      exerciseName: s.exerciseName,
      exerciseId: s.exerciseId ?? undefined,
      setNumber: s.setNumber,
      actualReps: s.actualReps,
      weightKg: s.weightKg,
      targetReps: s.targetReps,
      isWarmup: !!s.isWarmup,
      rpe: s.rpe ?? undefined,
    })),
  };
  setCache(c);
}

export function getCachedSession(sessionId: number): CachedSession | null {
  return getCache()[String(sessionId)] || null;
}

/**
 * The view the UI renders: the cached server snapshot with every queued write
 * for this session applied on top, in order.
 */
export function materializeSets(sessionId: number): CachedSet[] {
  const cached = getCachedSession(sessionId);
  let sets: CachedSet[] = cached ? [...cached.sets] : [];

  for (const op of getQueue<WorkoutOp>()) {
    if (op.kind === 'logSet' && resolveSessionId(op.sessionId) === resolveSessionId(sessionId)) {
      const p = op.payload as any;
      sets.push({
        localId: op.localId,
        exerciseName: p.exerciseName,
        exerciseId: p.exerciseId,
        setNumber: p.setNumber,
        actualReps: p.actualReps,
        weightKg: p.weightKg,
        targetReps: p.targetReps,
        isWarmup: !!p.isWarmup,
        rpe: p.rpe,
        pending: true,
      });
    }
    if (op.kind === 'deleteSet' && resolveSessionId(op.sessionId) === resolveSessionId(sessionId)) {
      sets = sets.filter((s) => (op.setId == null ? s.localId !== op.localId : s.id !== op.setId));
    }
  }
  return sets;
}

// ─── Public write API (used by the session page) ─────────────────────────────

export function queueStartSession(
  workoutType: string,
  workoutPlanId?: number,
  plan?: unknown,
  routineId?: number,
): number {
  const tempSessionId = -Date.now();
  enqueue<StartSessionOp>({ id: uid(), kind: 'startSession', tempSessionId, workoutType, workoutPlanId, plan, routineId });
  // One writer for the "mid-workout" record: a session can only begin here.
  setActiveSession({ id: tempSessionId, title: workoutType, startedAt: new Date().toISOString() });
  const c = getCache();
  c[String(tempSessionId)] = {
    id: tempSessionId,
    workoutType,
    workoutPlanId,
    plan,
    startedAt: new Date().toISOString(),
    completedAt: null,
    sets: [],
  };
  setCache(c);
  return tempSessionId;
}

/** The plan the session is running, from cache — works offline, by design. */
export function getSessionPlan(sessionId: number): any {
  return getCachedSession(resolveSessionId(sessionId))?.plan ?? getCachedSession(sessionId)?.plan ?? null;
}

/** Notes survive a reload and a dropped connection, like everything else here. */
export function setSessionNotes(sessionId: number, notes: string) {
  const c = getCache();
  const s = c[String(sessionId)];
  if (s) {
    s.notes = notes;
    setCache(c);
  }
}

export function queueLogSet(sessionId: number, payload: Record<string, unknown>): string {
  const localId = uid();
  enqueue<LogSetOp>({ id: uid(), kind: 'logSet', sessionId, localId, payload });
  return localId;
}

/**
 * Deleting a set that never reached the server just drops its queued write —
 * otherwise we'd sync a set only to delete it a moment later.
 */
export function queueDeleteSet(sessionId: number, set: CachedSet) {
  const own = (op: WorkoutOp & { tries?: number }) => op.kind === 'logSet' && op.localId === set.localId;
  const waiting = getQueue<WorkoutOp & { tries?: number }>().find(own);
  if (waiting && !waiting.tries) return removeOps<WorkoutOp>(own);
  // Sent, but the answer has not come (or got lost): the server may have it, so it needs a real delete.
  enqueue<DeleteSetOp>({ id: uid(), kind: 'deleteSet', sessionId, setId: set.id, localId: set.localId });
}

export function queueCompleteSession(sessionId: number, finish?: FinishPayload) {
  enqueue<CompleteSessionOp>({ id: uid(), kind: 'completeSession', sessionId, finish });
  setActiveSession(null);
  const c = getCache();
  const s = c[String(sessionId)];
  if (s) { s.completedAt = new Date().toISOString(); setCache(c); }
}

// ─── Replay ──────────────────────────────────────────────────────────────────

// Once an op leaves the queue it stops contributing to materializeSets(), so
// without re-caching the server's view the just-synced sets would briefly
// disappear from the UI. Refresh every session we touched before notifying.
const refresh = (sessionId: number) => {
  const sid = resolveSessionId(sessionId);
  return {
    key: `session:${sid}`,
    run: async () => {
      const same = sameAccount();
      const fresh = await workoutsApi.getSession(sid);
      if (same() && fresh?.data) cacheSession(sid, fresh.data);
    },
  };
};

/** The open workout an earlier try of this start made: same name, not one we already know, begun nearest to ours. */
async function findStarted(op: StartSessionOp): Promise<number | undefined> {
  const { data } = await workoutsApi.getSessions();
  const known = Object.values(getIdMap());
  const off = (s: any) => Math.abs(new Date(s.startedAt).getTime() + op.tempSessionId); // the temp id is minus the start time
  return (data as any[])
    .filter((s) => !s.completedAt && s.workoutType === op.workoutType && !known.includes(s.id))
    .sort((a, b) => off(a) - off(b))[0]?.id;
}

registerOp<StartSessionOp>('startSession', {
  async send(op) {
    const same = sameAccount();
    const start = async (key: string) =>
      (await workoutsApi.startSession(op.workoutType, op.workoutPlanId, op.plan, key, op.routineId)).data?.id;
    let realId = await start(op.id);
    // "Done before", from a time when the server did not keep its answer. Find the workout that made,
    // or start it under a new key if the server never got that far.
    if (typeof realId !== 'number') realId = (await findStarted(op)) ?? (await start(uid()));
    // No response on these errors, so the outbox keeps the op and everything behind it.
    if (typeof realId !== 'number') throw new Error('the server has not said which workout this is');
    if (!same()) throw new Error('account changed while sending');
    const map = getIdMap();
    map[String(op.tempSessionId)] = realId;
    setIdMap(map);
    // The bar's Resume button holds this id; leaving it pointing at the
    // temp one would navigate to a session the server has never heard of.
    remapActiveSession(op.tempSessionId, realId);

    // Carry the cached session (and its sets) over to the real id.
    const c = getCache();
    const temp = c[String(op.tempSessionId)];
    if (temp) { c[String(realId)] = { ...temp, id: realId }; delete c[String(op.tempSessionId)]; setCache(c); }
  },
});

registerOp<LogSetOp>('logSet', {
  async send(op) {
    const sid = resolveSessionId(op.sessionId);
    if (sid < 0) throw new Refused('Its workout never reached the server.');
    const same = sameAccount();
    const { data } = await workoutsApi.logSet(sid, op.payload, op.id);
    // The set's number, or "had it already". Anything else (another server's JSON) keeps it queued.
    if (typeof data?.id !== 'number' && !data?.duplicate) throw new Error('the server has not said it has the set');
    const c = getCache();
    const s = c[String(sid)];
    // Into the cached workout before the op leaves the queue, so the tick never blinks.
    if (same() && s && data?.id && !s.sets.some((x) => x.id === data.id)) {
      s.sets.push({ ...(op.payload as any), id: data.id, localId: op.localId });
      setCache(c);
    }
  },
  after: (op) => refresh(op.sessionId),
});

registerOp<DeleteSetOp>('deleteSet', {
  async send(op) {
    const id = op.setId ?? getCachedSession(resolveSessionId(op.sessionId))?.sets.find((s) => s.localId === op.localId)?.id;
    if (id != null) await workoutsApi.deleteSet(id, op.id);
  },
  settled: (status) => status === 404, // already gone
  after: (op) => refresh(op.sessionId),
});

registerOp<CompleteSessionOp>('completeSession', {
  send(op) {
    const sid = resolveSessionId(op.sessionId);
    if (sid < 0) throw new Refused('Its workout never reached the server.');
    return workoutsApi.completeSession(sid, op.finish, op.id);
  },
  settled: (status) => status === 404, // binned, or finished empty before
  after: (op) => refresh(op.sessionId),
});

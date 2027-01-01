/**
 * Workout writes and the cached session the UI renders them over.
 *
 * Reads render from a cached server snapshot with the pending writes applied on
 * top, so the UI looks identical online and offline. The queue functions here
 * are the only way a session starts, gets a set, loses one, finishes or is
 * thrown away, and each has stored it on the phone before it returns.
 *
 * A set is named by its `uid` (the plan row it was ticked on), never by its
 * number. Today's server has no such field, no way to change a set and ignores
 * what it doesn't know, so an edit is a new set posted first and the old one
 * deleted second: a lost answer at any point ends with one set, never none.
 *
 * ponytail: a workout synced late gets the server's clock for its start and
 * finish, so its length and day can be wrong there. The phone keeps and shows
 * its own times, and already sends them for the day the server takes them.
 * A plan edited mid-workout stays on this phone (lib/workout/working.ts).
 */
import { workoutsApi } from '../api';
import { sameAccount, writeMine } from '../account';
import { getActiveSession, remapActiveSession, setActiveSession } from '../active-session';
import { dropWorking, moveWorking, openWorking } from '../workout/working';
import { endRest, restNow } from '../workout/rest-store';
import type { DoneSet } from '../workout/types';
import {
  dropRefused, enqueue, getIdMap, getQueue, getRefused, onFull, read, Refused, registerOp, removeOps,
  resolveSessionId, setIdMap, uid, write,
} from './core';

const SESSION_KEY = 'reprush_session_cache_v1';
/** Finished workouts kept for showing offline. */
const KEEP_FINISHED = 20;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CachedSet {
  id?: number;        // server id, once synced
  /** The plan row's id; `srv-<id>` for a server set this phone did not tick. */
  uid: string;
  localId: string;    // always equals `uid`; the old page reads this name
  exerciseName: string;
  /** Catalog id. Ranks and recovery key off this, so v2 always sends it. */
  exerciseId?: string;
  setNumber: number;
  actualReps: number;
  weightKg: number;
  targetReps?: number;
  isWarmup?: boolean;
  rpe?: number;
  state: 'saved' | 'waiting' | 'refused';
  /** The server's words, when refused. */
  reason?: string;
  loggedAt?: number;
  editedAt?: number;
  /** Server ids this set had before an edit and that are not deleted yet. */
  was?: number[];
  pending?: boolean;  // `state === 'waiting'`, for the old page
}

/** What the finish flow collects (SPEC §5.3), replayed with the completion. */
export interface FinishPayload {
  notes?: string;
  caption?: string;
  tracked?: boolean;
  privacy?: 'private' | 'friends' | 'discovery';
  hideBodyweight?: boolean;
  /** Set here, by this phone's clock. */
  finishedAt?: number;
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
  startedAt?: number;
  timeZone?: string;
  clientId?: string;
};
/** `localId` is the set's `uid`. Queues written before v3 have a random one, which works the same. */
type LogSetOp = { id: string; kind: 'logSet'; sessionId: number; localId: string; payload: Record<string, unknown> };
/** `setId` only in queues written before v3. */
type DeleteSetOp = { id: string; kind: 'deleteSet'; sessionId: number; setId?: number; localId?: string };
type CompleteSessionOp = { id: string; kind: 'completeSession'; sessionId: number; finish?: FinishPayload };
type BinSessionOp = { id: string; kind: 'binSession'; sessionId: number };
type WorkoutOp = StartSessionOp | LogSetOp | DeleteSetOp | CompleteSessionOp | BinSessionOp;
type Queued = WorkoutOp & { tries?: number };

/** The session an op belongs to, by whatever name it has now. */
const sessionOf = (op: WorkoutOp) => resolveSessionId(op.kind === 'startSession' ? op.tempSessionId : op.sessionId);
const isFor = (sessionId: number) => {
  const sid = resolveSessionId(sessionId);
  return (op: WorkoutOp) => 'kind' in op && sessionOf(op) === sid;
};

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
type Cache = Record<string, CachedSession>;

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

const getCache = (): Cache => read(SESSION_KEY, {});
const entry = (c: Cache, sessionId: number): CachedSession | undefined =>
  c[String(resolveSessionId(sessionId))] ?? c[String(sessionId)];

/** Drops finished workouts beyond the newest `keep`, except any with something still to send. */
function prune(c: Cache, keep: number, spare?: number): boolean {
  const unsent = new Set([...getQueue<Queued>(), ...getRefused().map((r) => r.op as Queued)]
    .filter((op) => 'sessionId' in op || 'tempSessionId' in op).map(sessionOf));
  const old = Object.values(c)
    .filter((s) => s.completedAt && s.id !== spare && !unsent.has(resolveSessionId(s.id)))
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)))
    .slice(keep);
  old.forEach((s) => delete c[String(s.id)]);
  return old.length > 0;
}

/** `spare`: the workout just touched, which an old finished one must not lose itself over. */
function setCache(c: Cache, spare?: number) {
  prune(c, KEEP_FINISHED, spare);
  return write(SESSION_KEY, c);
}

onFull(() => {
  const c = getCache();
  if (prune(c, 0)) writeMine(SESSION_KEY, c);
});

export function cacheSession(sessionId: number, data: any) {
  // Not a workout: a login page read as one would wipe the sets we hold.
  if (!Array.isArray(data?.sets)) return;
  const c = getCache();
  const prev = c[String(sessionId)];
  // A set keeps the id the page knows it by, so a queued un-tick still finds it.
  const known = new Map((prev?.sets ?? []).map((s) => [s.id, s]));
  // Ids an edit replaced are not sets any more, deleted yet or not.
  const gone = new Set((prev?.sets ?? []).flatMap((s) => s.was ?? []));
  c[String(sessionId)] = {
    id: sessionId,
    workoutType: data.workoutType,
    workoutPlanId: data.workoutPlanId,
    // The phone's own times win: the server's are when the sync happened.
    startedAt: prev?.startedAt ?? data.startedAt,
    completedAt: (data.completedAt && (prev?.completedAt ?? data.completedAt)) || prev?.completedAt || null,
    // Never overwrite a locally-held plan with nothing: a session started
    // offline has its plan only here until the outbox drains.
    plan: parsePlan(data.plan) ?? prev?.plan,
    notes: data.notes ?? prev?.notes,
    sets: data.sets.filter((s: any) => !gone.has(s.id)).map((s: any): CachedSet => {
      const have = known.get(s.id);
      const name = have?.uid ?? have?.localId ?? `srv-${s.id}`;
      const at = have?.loggedAt ?? (s.loggedAt ? new Date(s.loggedAt).getTime() : undefined);
      return {
        id: s.id,
        uid: name,
        localId: name,
        exerciseName: s.exerciseName,
        exerciseId: s.exerciseId ?? undefined,
        setNumber: s.setNumber,
        actualReps: s.actualReps,
        weightKg: s.weightKg,
        targetReps: s.targetReps ?? undefined,
        isWarmup: !!s.isWarmup,
        rpe: s.rpe ?? undefined,
        state: 'saved',
        loggedAt: at,
        editedAt: have?.editedAt,
        was: have?.was,
      };
    }),
  };
  setCache(c, sessionId);
}

export function getCachedSession(sessionId: number): CachedSession | null {
  return entry(getCache(), sessionId) ?? null;
}

const fromPayload = (localId: string, p: any, state: CachedSet['state']): CachedSet => ({
  uid: localId,
  localId,
  exerciseName: p.exerciseName,
  exerciseId: p.exerciseId,
  setNumber: p.setNumber,
  actualReps: p.actualReps,
  weightKg: p.weightKg,
  targetReps: p.targetReps,
  isWarmup: !!p.isWarmup,
  rpe: p.rpe,
  loggedAt: p.loggedAt,
  editedAt: p.editedAt,
  state,
  pending: state === 'waiting',
});

/**
 * The view the UI renders: the cached server snapshot with every queued write
 * for this session applied on top, in order, then what the server refused.
 */
export function materializeSets(sessionId: number): CachedSet[] {
  const same = isFor(sessionId);
  let sets: CachedSet[] = (getCachedSession(sessionId)?.sets ?? [])
    .map((s) => ({ ...s, uid: s.uid ?? s.localId, state: 'saved' }));
  /** An edit stays on its row; a new set goes last. */
  const put = (set: CachedSet) => {
    const at = sets.findIndex((s) => s.uid === set.uid);
    if (at < 0) sets.push(set);
    else sets[at] = { ...set, id: sets[at].id };
  };

  const queue = getQueue<Queued>().filter(same);
  for (const op of queue) {
    if (op.kind === 'logSet') put(fromPayload(op.localId, op.payload, 'waiting'));
    if (op.kind === 'deleteSet') {
      sets = sets.filter((s) => s.uid !== op.localId && (op.setId == null || s.id !== op.setId));
    }
  }
  for (const { op, reason } of getRefused()) {
    const r = op as Queued;
    if (r.kind !== 'logSet' || !same(r)) continue;
    // A newer try of the same set, waiting or saved, is what counts.
    if (queue.some((q) => q.kind === 'logSet' && q.localId === r.localId)) continue;
    const have = sets.find((s) => s.uid === r.localId);
    if (have && (have.editedAt ?? 0) >= Number(r.payload.editedAt ?? 0)) continue;
    put({ ...fromPayload(r.localId, r.payload, 'refused'), reason });
  }
  return sets;
}

// ─── Public write API ────────────────────────────────────────────────────────

export function queueStartSession(
  workoutType: string,
  workoutPlanId?: number,
  plan?: unknown,
  routineId?: number,
): number {
  const now = Date.now();
  const tempSessionId = -now;
  const id = uid();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  enqueue<StartSessionOp>({
    id, kind: 'startSession', tempSessionId, workoutType, workoutPlanId, plan, routineId,
    startedAt: now, timeZone, clientId: id,
  });
  const startedAt = new Date(now).toISOString();
  // One writer for the "mid-workout" record: a session can only begin here.
  setActiveSession({ id: tempSessionId, title: workoutType, startedAt });
  const c = getCache();
  c[String(tempSessionId)] = {
    id: tempSessionId, workoutType, workoutPlanId, plan, startedAt, completedAt: null, sets: [],
  };
  setCache(c);
  openWorking(tempSessionId, plan);
  return tempSessionId;
}

/** The plan the session started with, from cache — works offline, by design. */
export function getSessionPlan(sessionId: number): any {
  return getCachedSession(sessionId)?.plan ?? null;
}

/** Notes survive a reload and a dropped connection, like everything else here. */
export function setSessionNotes(sessionId: number, notes: string) {
  const c = getCache();
  const s = entry(c, sessionId);
  if (s) {
    s.notes = notes;
    setCache(c, s.id);
  }
}

/**
 * Tick a set, or change one that is ticked. Only the newest version of a row
 * waits. False: the phone had no room, see `syncState().full`.
 */
export function queuePutSet(sessionId: number, set: DoneSet): boolean {
  const same = isFor(sessionId);
  // What was never sent can simply be replaced. What was, the server may have.
  removeOps<Queued>((op) =>
    (op.kind === 'logSet' || op.kind === 'deleteSet') && op.localId === set.uid && !op.tries && same(op));
  const { id: _serverId, uid: row, ...rest } = set;
  const payload = { ...rest, uid: row, editedAt: set.editedAt ?? Date.now() };
  return enqueue<LogSetOp>({ id: uid(), kind: 'logSet', sessionId, localId: row, payload });
}

/**
 * Deleting a set that never reached the server just drops its queued write —
 * otherwise we'd sync a set only to delete it a moment later.
 */
export function queueRemoveSet(sessionId: number, rowUid: string): void {
  const same = isFor(sessionId);
  const own = (op: Queued) => op.kind === 'logSet' && op.localId === rowUid && same(op);
  removeOps<Queued>((op) => own(op) && !op.tries);
  // Taking a refused set off the screen is the person saying to throw it away.
  dropRefused(getRefused().filter((r) => own(r.op as Queued)).map((r) => r.op.id));
  const sent = getQueue<Queued>().some(own);
  const cached = getCachedSession(sessionId)?.sets.some((s) => (s.uid ?? s.localId) === rowUid);
  // Sent without an answer counts: the server may have it, so it needs a real delete.
  if (!sent && !cached && !/^srv-\d+$/.test(rowUid)) return;
  enqueue<DeleteSetOp>({ id: uid(), kind: 'deleteSet', sessionId, localId: rowUid });
}

/** The old page's names. */
export function queueLogSet(sessionId: number, payload: Record<string, unknown>): string {
  const row = uid();
  queuePutSet(sessionId, { ...(payload as unknown as DoneSet), uid: row });
  return row;
}
export function queueDeleteSet(sessionId: number, set: CachedSet) {
  queueRemoveSet(sessionId, set.uid ?? set.localId);
}

/** The phone's own "you are mid-workout" records, if they are about this session. */
function closeLive(sessionId: number) {
  const sid = resolveSessionId(sessionId);
  const active = getActiveSession();
  if (active && resolveSessionId(active.id) === sid) setActiveSession(null);
  const rest = restNow().sessionId;
  if (rest != null && resolveSessionId(rest) === sid) endRest();
}

/** False when it is already finished or waiting to be: a second tap changes nothing. */
export function queueCompleteSession(sessionId: number, finish?: FinishPayload): boolean {
  const same = isFor(sessionId);
  const waiting = getQueue<Queued>().some((op) => op.kind === 'completeSession' && same(op));
  if (waiting || getCachedSession(sessionId)?.completedAt) return false;
  const finishedAt = Date.now();
  const stored = enqueue<CompleteSessionOp>({
    id: uid(), kind: 'completeSession', sessionId, finish: { ...finish, finishedAt },
  });
  // Phone full: it is held in memory and sends, but keep everything that could rebuild it.
  if (!stored) return true;
  closeLive(sessionId);
  const c = getCache();
  const s = entry(c, sessionId);
  if (s) {
    s.completedAt = new Date(finishedAt).toISOString();
    setCache(c, s.id);
  }
  dropWorking(sessionId);
  return true;
}

/** Throw a workout away, running or past. */
export function queueBinSession(sessionId: number): void {
  const same = isFor(sessionId);
  const start = getQueue<Queued>().find((op) => op.kind === 'startSession' && same(op));
  removeOps<Queued>((op) => !op.tries && same(op));
  dropRefused(getRefused().filter((r) => same(r.op as Queued)).map((r) => r.op.id));
  // A start that never left the phone: there is nothing to delete anywhere.
  if (!start || start.tries) enqueue<BinSessionOp>({ id: uid(), kind: 'binSession', sessionId });
  closeLive(sessionId);
  const c = getCache();
  delete c[String(sessionId)];
  delete c[String(resolveSessionId(sessionId))];
  setCache(c);
  dropWorking(sessionId);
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
      // A binned one must not come back.
      if (getQueue<Queued>().some((op) => op.kind === 'binSession' && sessionOf(op) === sid)) return;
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
    const extra = { startedAt: op.startedAt, timeZone: op.timeZone, clientId: op.clientId };
    const start = async (key: string) => (await workoutsApi.startSession(
      op.workoutType, op.workoutPlanId, op.plan, key, op.routineId, { ...extra, sentAt: Date.now() },
    )).data?.id;
    let realId = await start(op.id);
    // "Done before", from a time when the server did not keep its answer. Find the workout that made,
    // or start it under a new key if the server never got that far.
    if (typeof realId !== 'number') realId = (await findStarted(op)) ?? (await start(uid()));
    // No response on these errors, so the outbox keeps the op and everything behind it.
    if (typeof realId !== 'number') throw new Error('the server has not said which workout this is');
    if (!same()) throw new Error('account changed while sending');
    // Before the map: from then on everyone looks under the real id.
    moveWorking(op.tempSessionId, realId);
    const map = getIdMap();
    map[String(op.tempSessionId)] = realId;
    setIdMap(map);
    // The bar's Resume button holds this id; leaving it pointing at the
    // temp one would navigate to a session the server has never heard of.
    remapActiveSession(op.tempSessionId, realId);

    // Carry the cached session (and its sets) over to the real id.
    const c = getCache();
    const temp = c[String(op.tempSessionId)];
    if (temp) { c[String(realId)] = { ...temp, id: realId }; delete c[String(op.tempSessionId)]; setCache(c, realId); }
  },
});

/** A set on the server that answers to this one and that no other row of this phone holds. */
async function findSet(sid: number, op: LogSetOp): Promise<number | undefined> {
  const { data } = await workoutsApi.getSession(sid);
  const rows = getCachedSession(sid)?.sets ?? [];
  const taken = new Set(rows.flatMap((s) => [...(s.was ?? []), ...(s.uid !== op.localId && s.id ? [s.id] : [])]));
  const own = rows.find((s) => s.uid === op.localId)?.id;
  const p = op.payload as any;
  const fit = ((data?.sets ?? []) as any[]).filter((s) =>
    !taken.has(s.id) && s.exerciseName === p.exerciseName && s.setNumber === p.setNumber
    && s.actualReps === p.actualReps && Math.abs(s.weightKg - p.weightKg) < 0.005);
  return (fit.find((s) => s.id !== own) ?? fit[0])?.id;
}

/** Already gone is what we wanted. */
async function deleteOnServer(id: number, key: string) {
  try {
    await workoutsApi.deleteSet(id, key);
  } catch (err: any) {
    if (err?.response?.status !== 404) throw err;
  }
}

registerOp<LogSetOp>('logSet', {
  async send(op) {
    const sid = resolveSessionId(op.sessionId);
    if (sid < 0) throw new Refused('Its workout never reached the server.');
    const same = sameAccount();
    const post = async (key: string) => (await workoutsApi.logSet(sid, op.payload, key)).data;
    let data = await post(op.id);
    if (typeof data?.id !== 'number') {
      // "Had it already" without saying which, or another server's JSON. Look, and if it isn't
      // there send it once more; still no number keeps it queued.
      const found = await findSet(sid, op);
      data = found != null ? { id: found } : await post(`${op.id}-2`);
      if (typeof data?.id !== 'number') throw new Error('the server has not said it has the set');
    }
    if (!same()) return;
    const id: number = data.id;

    // Into the cached workout before the op leaves the queue, so the tick never blinks.
    const c = getCache();
    const s = entry(c, sid);
    const before = s?.sets.find((x) => (x.uid ?? x.localId) === op.localId);
    const olds = new Set(before?.was);
    if (before?.id) olds.add(before.id);
    // A set from elsewhere names its own server id.
    if (!before && /^srv-\d+$/.test(op.localId)) olds.add(Number(op.localId.slice(4)));
    olds.delete(id);
    const saved: CachedSet = {
      ...fromPayload(op.localId, op.payload, 'saved'), pending: undefined, id, was: Array.from(olds),
    };
    if (s) {
      const at = before ? s.sets.indexOf(before) : s.sets.length;
      s.sets = s.sets.filter((x) => x !== before && x.id !== id);
      s.sets.splice(at, 0, saved);
      setCache(c, s.id);
    }

    // The new one is safe, so the old ones can go.
    for (const old of Array.from(olds)) await deleteOnServer(old, `${op.id}-d${old}`);
    if (!olds.size || !same()) return;
    const after = getCache();
    const row = entry(after, sid)?.sets.find((x) => x.uid === op.localId);
    if (row) { row.was = undefined; setCache(after, sid); }
  },
  after: (op) => refresh(op.sessionId),
});

registerOp<DeleteSetOp>('deleteSet', {
  async send(op) {
    const sid = resolveSessionId(op.sessionId);
    const row = getCachedSession(sid)?.sets.find((s) => (s.uid ?? s.localId) === op.localId);
    const ids = new Set<number>(row?.was);
    if (row?.id) ids.add(row.id);
    if (op.setId != null) ids.add(op.setId);
    if (!row && op.localId && /^srv-\d+$/.test(op.localId)) ids.add(Number(op.localId.slice(4)));
    for (const id of Array.from(ids)) await deleteOnServer(id, `${op.id}-d${id}`);
    const c = getCache();
    const s = entry(c, sid);
    if (s) {
      s.sets = s.sets.filter((x) => (x.uid ?? x.localId) !== op.localId && !(x.id && ids.has(x.id)));
      setCache(c, s.id);
    }
  },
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

registerOp<BinSessionOp>('binSession', {
  async send(op) {
    const sid = resolveSessionId(op.sessionId);
    // Its start was refused: the server has nothing to delete.
    if (sid > 0) await workoutsApi.bin(sid, op.id);
  },
  settled: (status) => status === 404,
});

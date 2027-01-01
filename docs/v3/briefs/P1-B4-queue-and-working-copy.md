# P1-B4: the queue's workout writes and the saved working copy

> **Parked, 28 December: frontend first.** The phone half is built now, over today's server, in `F-B0-phone-plumbing.md`. What is left here for later: send `putSet`, `savePlan` and `exerciseNote` to the new endpoints from inside `lib/offline/workout.ts`.

**Goal.** Every change in a live workout is on the phone before the screen shows it, and reaches the server in order, once, from any tab. The old queue on people's phones still drains.

**After:** B1, B2, B3 and the Core changes. This piece leaves the old session page working; B5 moves it over.

## Read first

- `docs/v3/contracts/workout.md`, both parts. `docs/v3/contracts/accounts.md` "Names" and "The rule".
- `frontend/src/lib/offline/core.ts` whole: `registerOp`, `enqueue`, `removeOps`, `Refused`, `onFull`, `tries`.
- `frontend/src/lib/offline/workout.ts` whole. `frontend/src/lib/active-session.ts`. `frontend/src/lib/api/workouts.ts`.
- `frontend/src/lib/workout/*` from B3.

## Build

**`lib/api/workouts.ts`**: add `start(body, key)`, `active()`, `complete(id, body, key)`, `bin(id, key)`, `putSet(id, uid, body, key)`, `removeSet(id, uid, editedAt, key)`, `putPlan(id, plan, key)`, `live(id, rev?)`, `liftInfo(ids, except?)`, `putNote(exerciseId, body, key)`. Each adds `sentAt: Date.now()` when it is called, never when it is queued. Encode every id in a path. Keep the old ones that `lib/offline` needs for old ops; delete `resetSession` in B5.

**`lib/offline/workout.ts`**. Old op kinds `logSet` and `deleteSet` stay registered as they are: phones hold them. New kinds:

| Kind | Fields beside `id`, `kind`, `sessionId` | `settled` |
|---|---|---|
| `startSession` | as now, plus `startedAt`, `timeZone`. `clientId` is the op's `id` | |
| `putSet` | `set: PutSet` | |
| `removeSet` | `uid`, `editedAt` | 404 |
| `savePlan` | `plan` | any 4xx: a lost plan costs nothing, sets have their own rows |
| `completeSession` | `finish`, now with `finishedAt`, `notes`, `hideBodyweight` | 404 |
| `binSession` | | 404 |
| `exerciseNote` (no `sessionId`) | `exerciseId`, `text`, `pinned`, `editedAt` | |

- `PutSet` = B3's `DoneSet` without `id`; `editedAt` from `nextEdit`.
- An old `startSession` op has no `startedAt`: use `-tempSessionId`. An old `completeSession` op has no `finishedAt`: send none.
- **Only the newest waits.** `queuePutSet`, `queuePlan` and `queueExerciseNote` first `removeOps` the same uid, session or lift **without `tries`**. One that was sent stays in front.
- `queueRemoveSet`: drop unsent `putSet`s for the uid. If the cached workout doesn't know the set and none was sent, stop there. Else queue `removeSet`.
- `queueCompleteSession`: false when a `completeSession` for this workout waits or the cached one has `completedAt` (19). Otherwise queue it, clear the active workout, mark the cached one, drop the working copy. **In that order, and only when `enqueue` gave true.** When it gave false (full phone), keep the working copy, return true, and let `syncState().full` speak.
- `queueBinSession`: `removeOps` everything for this workout that has no `tries`. If its start was never tried, that is all. Else queue `binSession`. Then clear the active workout, the rest, the cached workout and the working copy.

**Sending.** For every op with a temp id: `resolveSessionId`; still negative means `throw new Refused('Its workout never reached the server.')`. After each wait check `sameAccount()`; not the same: throw a plain `Error`.
- **"Done" without a result is not an answer.** When a workout write comes back with `duplicate: true` and without what it should hold (`id`, `set`, `plan`), send it once more under `uid()` as key. The server's own ids make that harmless. Still nothing: throw a plain `Error`, so it waits. This replaces `findStarted`.
- **Store what the reply says before returning**, so a tick never blinks: `putSet` puts `reply.set` into the cached workout by `uid`, or takes it out when null; `removeSet` likewise; `savePlan` with `stale` calls `adoptRemote`; `startSession` maps the id, moves the cached workout, the active workout, the rest and the working copy to the real id, and closes the cached ones named in `closed`.
- `stale` on a `putSet` also fires `reprush:other-device`.

**The cached workout.** A set's key is `uid`: `s.uid ?? s.clientId ?? 'srv-' + s.id`. `localId` stays as an alias with the same value until B5. The refresh after a drain never writes a plan. `materializeSets`: cached sets by `uid`, then every waiting op in order, then refused `putSet`s that nothing newer replaced, with `state` and `reason`. `rebuild` nothing else: ops always win over the cache.

Keep the 20 newest finished workouts in the cache. `onFull`: throw away all finished ones with nothing waiting, and `reprush_lift_info_v1`.

**`lib/workout/working.ts`** (new): the working copy in storage, under `reprush_working_copy_v1/<sessionId>`.
- `loadWorking(sessionId): WorkingCopy | null`: tries the id, then the temp or real twin from the id map. Another `v` or broken JSON: null, and the plan comes from the cached workout.
- `change(sessionId, edit: (c: WorkingCopy) => WorkingCopy): boolean`: **reads the stored copy again**, applies, writes with `tab` and `at`, tells listeners. Never write a copy that has been sitting in React state: another tab may have changed it. False when the phone is full.
- `openWorking(sessionId, plan, notes)`: makes it with `ensureUids` when there is none. If the server's or cached plan is newer, `mergeRemote`.
- `adoptRemote(sessionId, plan)`, `dropWorking(sessionId)`, `moveWorking(temp, real)`, `subscribeWorking(fn)` (also on `storage` events). `tabId()`: random, in `sessionStorage`.
- On write, no waiting: a phone kills an app without warning. One copy is about 5 KB.

**`lib/workout/start.ts`** (new). `findUnfinished(): Promise<{ id; title; startedAt; sets; lastSetAt; here: boolean } | null>`: the active workout on this phone first. Else `active()`, given 1.5 s; no answer means null. Ignore one that is queued here to be finished or binned. `openUnfinished(id)`: fetch it, cache it, `openWorking`, `setActiveSession`.

**`lib/offline/index.ts`** is the Director's: put the export lines in your report.

## Edge cases

**1, 2** `change` on every key and edit. **3** temp id to finish with no signal. **4** uid and `clientId`. **5** `stale`, `storage`. **6** `findUnfinished`. **13** Undo is a `putSet` with the same uid and a newer `editedAt`. **14** booleans above. **19** `queueCompleteSession`. **56** times travel with the op.

## Prove it

Rewrite `tools/checks/outbox-workout.mjs` for the new functions, keeping the way it opens tabs and its pretend server. One drill each:
1. No signal: start, 3 sets, an un-tick, Undo, a swap, finish twice. Then sync: one workout, right sets, right start and end times, one finish.
2. The reply is lost at each step in turn (the server did it, the phone hears nothing): the end is the same as without.
3. `{ ok: true, duplicate: true }` to a start and to a set: sent again, nothing lost.
4. Two tabs edit the plan and type at once: both edits are there.
5. An old queue with `logSet` and `deleteSet` drains.
6. Bin before the start was sent: nothing is sent. Bin after: one `binSession`.
7. Full phone at the finish: the working copy is still there and `full` is true.
8. The start is refused: its sets are in the refused list with a reason, and Try again saves all in order.
9. Log in as someone else between two sends: nothing lands in their storage.

`node tools/checks/outbox-core.mjs` still passes. Then `bash tools/check.sh`, and log three sets on 4120 on the old page.

## Not in this piece

Pages (B5). `core.ts`, `client.ts`, `account.ts`: Director and A.

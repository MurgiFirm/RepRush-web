# F-B0: the live workout, safe on the phone

**After:** F-A0 (the new queue and accounts) and P1-B3. **Needs from the kit: nothing**, so it can start before any kit piece. Frontend only: the server stays exactly as it is.

**Goal.** Every change in a live workout is on the phone before the screen shows it, and reaches today's server in order, once. The function names are the final ones, so the parked backend pieces later change only the inside of one file.

## Read first

- `docs/v3/contracts/workout.md`: "What is true", "On the phone", part 2. `docs/v3/contracts/accounts.md`: "Names".
- `frontend/src/lib/offline/core.ts` whole. `frontend/src/lib/offline/workout.ts` whole: you change it.
- `frontend/src/lib/workout/{types,plan,merge,rest}.ts` from P1-B3.
- `frontend/src/lib/active-session.ts`. `frontend/src/lib/api/workouts.ts`.
- `backend/src/workouts/workouts.service.ts` 73–135 and 703–775: what the server really does with a start, a finish, a set and a delete. It has no set id from the phone, no plan update and no "active" call. It ignores extra fields.

## Build

### `lib/api/workouts.ts`

Add `active()`, `bin(id, key)` (`DELETE /workouts/sessions/:id` with `idem(key)`). `startSession` and `completeSession` take their extra fields as they are given. `active()` has no endpoint:

```ts
// SAMPLE: GET /workouts/active. Worked out from the real list, not invented
```

It calls `getSessions()` and returns `{ data: { session } }` with the newest one that has no `completedAt` and has a set, or began less than 12 h ago: `{ id, workoutType, startedAt, sets, lastSetAt }`, else `null`.

### `lib/offline/workout.ts`

Op kinds stay `startSession`, `logSet`, `deleteSet`, `completeSession`; phones hold them. New: `binSession`. `CachedSet` gains `uid`, `state: 'saved' | 'waiting' | 'refused'`, `reason?`, `loggedAt?`, `editedAt?`, `was?: number[]`. `localId` stays and always equals `uid`. A server set this phone doesn't know is `srv-<id>`.

- `queueStartSession`: as now, and the op also holds `startedAt` (ms), `timeZone`, `clientId` (the op's `id`), sent along with `sentAt`. Calls `openWorking(tempId, plan)`.
- `queuePutSet(sessionId, set: DoneSet): boolean`. First drop every `logSet` and `deleteSet` for this `uid` **without `tries`**. Then queue one `logSet` with `localId = uid` and the whole set as payload. Returns what `enqueue` returns.
- Sending a `logSet`: post it. Then in the cached workout: the entry with this `uid` gets the new server id, and the id it had before goes into `was`. Store. Then delete every id in `was` (404 is fine) and take it out. Post before delete, stored in between: a lost reply at any point ends with one set, never none and never two.
- `queueRemoveSet(sessionId, uid)`: drop untried `logSet`s for the uid. If none was tried and the cached workout has no such set, stop. Else queue `deleteSet` with `localId = uid`. Sending it deletes the cached id and everything in `was`. A uid `srv-<id>` names its server id by itself, so this also works for a workout that is not cached.
- Both also work on a **finished** workout: squad E's history (F-E8) edits past workouts with them, and bins one with `queueBinSession`.
- `cacheSession`: rows whose id is in any `was` are skipped. A refresh never touches the working copy.
- An answer without a number for `id` on a `logSet`: read the workout; a set there with the same lift, number, reps and weight that this phone doesn't know is ours: take its id. None: send once more under the key `<op id>-2`. Still nothing: throw a plain `Error`, so it waits.
- `materializeSets(sessionId)`: cached sets, then waiting ops in order (put replaces by `uid`, delete removes), then refused `logSet`s with `state: 'refused'` and the server's words.
- `queueCompleteSession(sessionId, finish): boolean`: false when a `completeSession` for it waits or the cached one has `completedAt` (19). Else queue it with `notes`, `caption`, `privacy`, `tracked`, `hideBodyweight`, `finishedAt`. Then, and only when stored: clear the active workout and the rest, mark the cached one complete **with the phone's own time**, drop the working copy. Phone full: change nothing else, return true.
- `queueBinSession(sessionId)`: drop everything for it that has no `tries`. Start never tried: that is all. Else queue `binSession`; 404 is settled. Then clear the active workout, rest, cached workout, working copy.
- `queueLogSet`, `queueDeleteSet`, `setSessionNotes` stay for the old page, as one-line calls to the new ones. F-B3 deletes them.
- Keep the 20 newest finished workouts. `onFull` throws away finished ones with nothing waiting.

**`queuePlan` does not exist yet.** There is no endpoint, so an edited plan lives on this phone only. Another phone gets the plan it started with, plus every set. Write that in the header.

### `lib/workout/working.ts`

The working copy, `reprush_working_copy_v1/<sessionId>`, through `readMine` and `writeMine`.

```ts
openWorking(sessionId, plan, notes?): WorkingCopy      // the stored one, else made with ensureUids
loadWorking(sessionId): WorkingCopy | null              // tries the temp or real twin too. Other `v`, broken JSON: null
change(sessionId, edit: (c: WorkingCopy) => WorkingCopy): boolean
dropWorking(sessionId): void      moveWorking(temp, real): void      subscribeWorking(fn): () => void
```

`change` **reads the stored copy again**, applies the edit, writes at once and tells listeners. Never write a copy that sat in React state: another tab may have changed it. No delay before writing: a phone kills an app without warning. `subscribeWorking` also listens to `storage`. `startSession`'s send calls `moveWorking`, before it maps the id.

### `lib/workout/rest-store.ts`

One rest, `reprush_rest_v1`, on P1-B3's `Rest`.

```ts
startRest(sec, sessionId, row: string | null): void     // sec 0: does nothing
addRest(sec): void                                       // to the end time; total never above 3600 s
endRest(): void                                          // clears it, no alert
endRestOf(row): void                                     // only when this row started it (13)
useRest(): { left: number; total: number; sessionId: number | null; row: string | null; over: boolean }
```

`over` is true from the end of a rest until `endRest()` or the next `startRest`. The hook ticks every 250 ms while a rest runs and looks again on `visibilitychange`. Each tick compares `Date.now()` with `performance.now()`; when `clockJump` says the clock moved, shift the stored times once (23). `left` comes from `restLeft`, so it is never negative and never above `total`. An old record without `startedAt`: `endsAt - totalSec × 1000`.

The alert (`sfx('rest')`, `haptic([80, 60, 120])`, only with `getPrefs().restAlert`) fires once per rest in one place, `rest-store.ts` itself, only if this tab wrote the rest or is visible.

### `lib/workout/start.ts`

```ts
findUnfinished(): Promise<{ id: number; title: string; startedAt: string; sets: number; lastSetAt: string | null; here: boolean } | null>
openUnfinished(id): Promise<number>      // fetch, cacheSession, openWorking, setActiveSession; gives the id to go to
```

`findUnfinished`: this phone's active workout first (`here: true`), no request. Else `active()`, given 1.5 s; no answer means null. Skip one that is queued here to be finished or binned.

### `lib/offline/index.ts`

The Director's file: put the new export lines in your report, and add them in your copy to run.

## Edge cases

**1, 2** `change`. **3** start to finish on the temp id. **4** `was`, the `-2` key. **5** two tabs: `change`, `storage`. **6** `findUnfinished`. **13** Undo is `queuePutSet` with the same `uid`. **14** booleans, `onFull`. **19** `queueCompleteSession`. **22, 23** `useRest`. **56** times travel in the op; today's server ignores them, see below.

## Prove it

Extend `tools/checks/outbox-workout.mjs`, keeping how it opens tabs and its pretend server. Make that server behave like today's: own ids, no `uid`, extra fields ignored. One drill each, all under 30 s:

1. No signal: start, 3 sets, one edited twice, one un-ticked and undone, one removed, finish twice. Then sync: one workout, exactly the right sets, one finish.
2. A synced set is edited; the reply is lost after the post, then after the delete: one set each time, with the new numbers.
3. `{ ok: true, duplicate: true }` to a set the server has, and to one it does not have: one set in both.
4. Two tabs change the working copy at once: both changes are there.
5. A queue from the old page (`logSet` with a random `localId`, `deleteSet` with `setId`) drains.
6. Bin before the start was sent: nothing is sent. Bin after: one `DELETE`, also when it answers 404.
7. Full phone at the finish: working copy still there, `syncState().full` true.
8. A rest with the clock moved an hour back and an hour ahead: `left` between 0 and `total`.
9. Temp id becomes real with a working copy open: `loadWorking` finds it under both.

`node tools/checks/outbox-core.mjs` still passes. `bash tools/check.sh`. Then on 4120 with the old page: start, log three sets, change one, reload, finish. History shows three sets.

## Known until the backend is unparked

A workout synced late gets the server's clock for start and finish, so its length and day can be wrong there. The phone shows its own times. `queueStartSession` and `queueCompleteSession` already send the right ones. Say so in the header, not on a screen.

## Not in this piece

Screens. `core.ts`, `client.ts`, `account.ts`. Anything in `backend/`.

# P1-B1: starting, finishing and binning a workout on the server

> **Parked, 28 December: frontend first.** Do not start this until the Director unparks it.

**Goal.** A workout starts once, ends once and at the right time, however late or often the phone says so, and there is never a second unfinished one lying around. Records get one definition, worked out from the sets instead of stored.

**Order.** First of the server pieces. Needs the entities and `contracts/workout.md` part 2 in place. **Beside:** B3.

## Read first

- `docs/v3/contracts/workout.md` part 1: shapes, codes and limits are law. `docs/v3/contracts/entities-b.md`.
- `backend/src/workouts/workouts.service.ts`: 73–159 (start, complete, boot sweep), 401–409 `resetSession`, 431–535 (history, summary), 703–772 (`logSet`, `deleteSet`), 776–822 (records), 859–901 (totals and bests, both count warm-ups today).
- `backend/src/workouts/workouts.controller.ts` 61–141. `backend/src/ranks/e1rm.ts`: `e1rm()`.
- `backend/src/users/users.service.ts` 183–195: how to clear every table that has a column.

## Build

**`backend/src/common/user-lock.ts`** (new). Requests from one person that change workouts run one after the other. The database has no transactions (`common.module.ts` says why).

```ts
const tails = new Map<string, Promise<unknown>>();
export function withLock<T>(key: string, run: () => Promise<T>): Promise<T> {
  const job = (tails.get(key) ?? Promise.resolve()).then(run);
  const tail = job.catch(() => undefined);
  tails.set(key, tail);
  void tail.then(() => { if (tails.get(key) === tail) tails.delete(key); });
  return job;
}
```

Never call it inside itself with the same key: it would wait forever. So public methods lock, and private ones (`closeOthers`, `removeWorkout`) don't. Key: `workout:<userId>`.

**`backend/src/common/phone-time.ts`** (new, pure). `phoneTime(t, sentAt, now): number | null`. Null unless `t` is a finite number. The phone's clock is off by `now - sentAt`; add that only when it is more than 120 s either way. Never later than `now`. Whole ms. Selfcheck: right clock, unchanged; phone a day ahead, a day taken off; the future gives `now`; a set from two days ago sent now with a right clock keeps its time; text gives null.

**`backend/src/workouts/refuse.ts`** (new). `refuse(status, code, message): HttpException` with body `{ statusCode, code, message }`. `gone()` = 404 `workout_gone` "This workout was deleted."

**`startSession(userId, body)`**, locked:
1. `clientId`: a string of 1 to 64 letters, digits, `-`, `_`; else null (old phones send none). If a workout with this `(userId, clientId)` exists, return it with `closed: []`.
2. A start is **never refused**, or every set behind it would be lost. `workoutType` is trimmed, cut to 120, and "Workout" when empty. A plan over 200 KB as JSON is stored as null. `routineId` that is not this person's becomes null. `timeZone` is kept only if `new Intl.DateTimeFormat('en', { timeZone })` does not throw. `startedAt` = `phoneTime(...)`, not older than 90 days, or now.
3. Close the others: this person's workouts with `completedAt` null and `startedAt` not after the new one. With sets: `completedAt` = its newest `loggedAt`, `privacy` stays null, stamp its routine. Without sets: leave it, because another phone may still be sending its sets; but delete those older than 30 days. A workout that began **after** the new one is left alone: the new one is an old offline workout arriving late.
4. Save. If the unique index refuses, read the row and return it.

**`activeSession(userId)`** for `GET active`: newest `startedAt` with `completedAt` null that has a set or began under 12 hours ago. Put this route above `sessions/:id`.

**`completeSession`**, locked, as in the contract:
- Missing: `gone()`. No sets: `removeWorkout`, answer `{ id, discarded: true }` (8).
- `completedAt` set **and** `privacy` not null: change nothing, `already: true` (19).
- Else `completedAt` = `phoneTime(finishedAt)`, at least the newest `loggedAt` and `startedAt`, or now when none was sent. One the server had closed is finished here too.
- `notes` cut to 2,000, `caption` to 300. `privacy` must be `private`, `friends` or `discovery`; anything else is stored as null. `tracked`, `hideBodyweight` only when boolean.
- Stamp `routines.lastUsedAt` with `completedAt`, only if it is later than what is there: a workout arriving late must not turn the split back.

**`removeWorkout(session)`** private: `forgetPost(manager, id)` from `social/post-cleanup.ts`, then delete from every table with a `sessionId` column, then the session. If that file does not exist yet, skip the call and say so under Asks. Foreign keys are off after the first save (sql.js resets them), so nothing is deleted for you. `DELETE sessions/:id` uses it, locked, and answers `{ id, deleted: true }`. `deleteSet` uses it for the last set.

**`backend/src/workouts/records.ts`** (new, pure): `findRecords` as in the contract. Go through the sessions by `startedAt`. Key is `exerciseId ?? exerciseName`. Skip warm-ups and `tracked === false`. Best set = highest `e1rm`; for a lift whose every set so far is 0 kg, most reps. No earlier workout with this lift: not a record. Selfcheck: first time is none; 100×5 then 100×6 is one; 100×5 then 105×1 is none; heavier warm-up is none; pull-ups 8 then 10 is one; removing the middle workout from the list changes the next one's `before`.

Use it in `getSessionHistory` (`prs` stays a list of names) and `getSessionSummary` (`prsHit` stays `{ name, weightKg }`, add `reps`).

**Stop storing records.** Delete `checkAndUpdatePR` and its call. `getBigThree1RMs`: one query for the person's working, tracked sets whose name contains bench, squat or deadlift, best `e1rm()` each, and the stored rows (typed in by hand) count too. `getPRs`: the stored rows, plus today's best per type when it beats them, in the same shape with `id: 0`. Add private `forgetRecord(userId, set)`: deletes the stored row an older version wrote for this set (same type, weight and reps, date within a day of `loggedAt`). `deleteSet` calls it.

**Readers.** `getWeeklyTotals`, `getBestLift`: leave out warm-ups and `tracked === false`. `getHeatmapData`: finished workouts only.

Run both selfchecks in `onModuleInit`, after the sweep that is there.

## Edge cases

- **6** Start closes the older one on the server. **8, 19** above. **7** `finishedAt` is the last set's time when the phone says so.
- **3, 4, 56** Start and finish carry their own times and can be replayed at any age.
- **12** Warm-ups are out of totals, bests and records. **20** Records follow the sets; `reward_claims` are not touched.
- **21** A lift with no `exerciseId` is keyed by name.

## Prove it

`tools/checks/b-lifecycle.mjs`, port 4121, `test@reprush.test`. Write it like `tools/checks/idempotency.mjs`, one line per check with its case number, deleting what it made:
1. Same `clientId` twice with different idempotency keys, and twice at once: one id.
2. Start A with a set, start B: `closed` names A, and A ends at its set's time. Start C dated two days ago: B stays open.
3. Finish with `finishedAt` two days ago and `sentAt` now: history shows that day. Finish again with another privacy: `already`, nothing changed.
4. Finish without sets: `discarded`, then 404 `workout_gone`.
5. A phone clock one day ahead: `startedAt` is not in the future.
6. Delete a workout holding a bench record: `GET prs` and history go back to the one before.
7. 20 sets sent at once while five requests that fail run beside them: all 20 are there after `node tools/stack.mjs down b` and `up b`.

Then `bash tools/check.sh`.

## Not in this piece

Sets by `uid`, plan, notes (B2). Anything in `frontend/`. Home's record count (D).

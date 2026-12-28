# P1-B2: sets, the plan and lift notes on the server

> **Parked, 28 December: frontend first.** Do not start this until the Director unparks it.

**Goal.** A set can be sent, changed or taken away from any phone, in any order and any number of times, and the newest edit wins. The server also keeps the changed plan and one note per lift, so another phone can carry on.

**After:** B1. **Beside:** B3.

## Read first

- `docs/v3/contracts/workout.md` part 1; `docs/v3/contracts/entities-b.md`.
- `backend/src/workouts/workouts.service.ts`: `logSet`, `deleteSet`, `previousSets`, and what B1 added (`withLock`, `phoneTime`, `refuse`, `removeWorkout`, `forgetRecord`).
- `backend/src/exercises/catalog.service.ts` 102–118: `find`, `resolveLegacyName`.
- `backend/src/profile/routine.entity.ts` 95–124: a person's own exercises, id `custom:<n>`. Today `logSet` turns that id into null.

## Build

**`backend/src/workouts/set-rules.ts`** (new, pure). `readSet(body): CleanSet`, throws `refuse(400, 'set_invalid', …)`:

| Field | Rule | Words |
|---|---|---|
| `actualReps` | whole number, 1 to 500 | "A set needs at least 1 rep." / "500 reps is the most for one set." |
| `weightKg` | 0 to 1,000, rounded to 0.01 | "1,000 kg is the most for one set." / "Weight can't be below 0." |
| `setNumber` | whole, 1 to 200 | "That set has no place in the workout." |
| `exerciseName` | trimmed, 1 to 120, longer is cut | "That set has no lift." |
| `targetReps` | whole, 1 to 500, else null | |
| `rpe` | 1 to 10, else null | |
| `isWarmup` | `=== true` | |

`NaN`, text and missing numbers are refused; `'5'` too. `cleanUid(v)`: 1 to 40 letters, digits, `-`, `_`; else `set_invalid`. `cleanPlan(v)`: an object with an `exercises` array of at most 60, each with a `sets` array of at most 50, at most 200 KB as JSON, else `plan_invalid`. Return it as it came: only its owner ever reads it. Selfcheck every row at its edges.

**`putSet(userId, sessionId, uid, body)`**, locked with B1's key:
1. Workout missing or not theirs: `gone()`. Read the body.
2. `editedAt` = `phoneTime(body.editedAt, body.sentAt) ?? now`.
3. Find the set by `clientId`. For `srv-<id>`, else by `id` within this workout. A `srv-` uid that finds nothing was deleted: answer `{ set: null, stale: true }`.
4. A `removed_sets` row for this uid with `editedAt` **the same or later**: `{ set: null, stale: true }`. An older one is deleted: this is an Undo.
5. The found set has a **later** `editedAt`: `{ set: <it>, stale: true }`. The same `editedAt` is a replay and goes through.
6. New and the workout has 300: `workout_full`.
7. Lift id: in the catalog; or `custom:<n>` and that row belongs to this person; or `resolveLegacyName(name)`.
8. New: insert with `clientId: uid`, `loggedAt` = `phoneTime(body.loggedAt)` between `startedAt` and the end. The end is `completedAt` when finished by hand, else now. If the **server** closed the workout (`privacy` null) and this set is later, move `completedAt` to it: a phone without signal was still training. Found: update the values, `clientId`, `editedAt`; keep `loggedAt`; call `forgetRecord` with the old values if weight, reps or lift changed.

**`removeSet(userId, sessionId, uid, editedAt, sentAt)`**, locked: workout missing: `gone()`. Set has a later `editedAt`: `{ removed: false, set, sessionDiscarded: false }`. Else delete it, `forgetRecord`, and write or update its `removed_sets` row, **also when there was no set**: another phone may still send it. If the workout is finished and now empty: `removeWorkout`, `sessionDiscarded: true`.

**`putPlan`**, locked: `gone()`, `cleanPlan`. `plan.editedAt` through `phoneTime` (missing: now). If the stored plan's is later: `{ stale: true, plan: <stored> }`. Else store. A finished workout keeps its plan: answer `{ stale: true, plan: <stored> }`.

**`liveSession(userId, sessionId, rev)`**: `gone()`; the session with its sets as `ServerSet[]` in `id` order, plan parsed. `rev` = first 12 characters of the sha1 of that JSON, so any change counts. Same `rev`: `{ rev, unchanged: true }`. It never writes.

**`liftInfo(userId, ids, except)`**: one query for the person's working sets of those ids in finished workouts other than `except`, grouped in code. `prev`: the sets of the newest such workout, by `setNumber`. `best`: highest `e1rm`, or most reps when all are 0 kg. `times`: workouts. Plus notes. Every asked id gets an entry. Split `ids` on commas, 60 at most. `previousSets` also reads finished workouts only: today the live workout's own sets show up as "last time".

**`putNote`**: `exerciseId` in the catalog or an own exercise, else 400 `set_invalid` "That lift isn't here." Text trimmed; over 500 is refused with 400 `set_invalid` "That note is over 500 letters. Trim it a bit." Older `editedAt` than stored: answer what is stored. Empty deletes the row.

**In `completeSession`**, before saving: number the sets again when the plan's rows have `uid`s. Walk the cards in order, count up per `exerciseId`, and give each row's set the next number; sets on no row follow by `loggedAt`. That way the same lift twice (15) and moved rows read right in history.

**Old routes.** `POST sessions/:id/sets` goes through `readSet`, the lock and the 300 limit. It accepts numbers only, as the old app sent them. `startSession`'s sweep also deletes `removed_sets` rows older than 60 days. Controllers only pass things on. Files other than those named: `workouts.controller.ts`, `workouts.module.ts` (add the two entities and `UserExercise`).

## Edge cases

- **4, 5** Steps 3 to 5. **10, 11** `readSet`. **15** Uid per row, numbers at finish. **21** Step 7: the name is always stored.
- **20** Works on finished workouts; the id, day and end stay.

## Prove it

`tools/checks/b-sets.mjs`, port 4121, under 30 s, undoing what it did:
1. One uid from two phones, `editedAt` 100 apart, sent in both orders and at once: the later weight stays, one row.
2. Remove, then a put with an older `editedAt`: stays away. With a newer one: back.
3. Remove a uid nobody sent, then the older put arrives: `stale`, no row.
4. `0`, `501`, `1.5`, `'5'`, `null` reps; `-1`, `1000.01` kg: 400 with the words above; 0 kg × 8 is fine. Set 301: `workout_full`.
5. Edit a finished workout's best squat down: `GET /ranks/exercise/<id>` and history change; its `completedAt` does not. Take its only set: 404 afterwards.
6. A set from before v3 (seed data) edited and removed through `srv-<id>`.
7. Plan: newer wins, older answers `stale` with the stored one, 61 lifts refused.
8. `live` twice with `rev`: `unchanged`; after a set edited with an **older** time than the newest set, a new `rev`.
9. `lift-info` with `except`: no set of the running workout in `prev`.
10. Another person's workout, set, own exercise: 404, 404, stored without that id.

Then `bash tools/check.sh`.

## Not in this piece

The phone (B3 to B5). The history screens (E). Rank targets (D).

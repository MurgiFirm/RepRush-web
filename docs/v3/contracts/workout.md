# Contract: the live workout

Squad B. Part 1 is for every squad, part 2 is the queue's Core changes (F-A0 applies them).

**28 December, frontend first.** Everything under "Endpoints" and "Records", marked `B1` or `B2`, is **parked**: it is what the server will do later. The columns are already merged. **F-B0** builds "On the phone" now, over today's endpoints, under the same names. What differs until B1 and B2 land is listed there.

# Part 1

## What is true

- **A set is one row in the plan, named by `uid`.** Not "set 3 of squat". So two phones ticking the same row make one set, the same lift can be in a workout twice (15), and moving rows loses nothing.
- **The newest edit wins**, by the time the person made it (5). Removing counts as an edit, and so does Undo.
- **Ticked sets live in the queue and on the server; everything else about a running workout lives in its working copy** on the phone. The plan is also sent, so another phone can go on.
- **A workout belongs to the day it began**, also when it arrives days later (55, 56): `gym_sessions.startedAt` is the phone's own start and `timeZone` (D's) the phone's zone. Use D's `sessionDay`.
- **Unfinished** = `completedAt` null. **Closed by the server** = `completedAt` set, `privacy` null: it was left behind, ends at its last set, is seen by nobody else, and can still be finished properly once.
- **`tracked: false`** ("Count towards my stats" off) must be left out of ranks, streak, goals, records, medals, volume and boards, and still shows in history. Today only the Spark payout reads it, so the switch on Finish does almost nothing. SQL: `tracked IS NOT 0`. **D and E: apply it in your readers.**
- **Warm-ups** count for nothing (12). Still counting them today: achievements volume and admin's `volumeOf` (A, E).
- **No transactions on the server.** All requests share one connection, so a rollback undoes other people's writes. Catch the unique clash instead.

## Endpoints

Under `/api/workouts`. Refusals are `{ statusCode, code, message }`. Times are ms from the phone; with `sentAt` the server corrects a wrong phone clock and never accepts the future.

```ts
POST   /sessions   { clientId, workoutType, plan, routineId?, workoutPlanId?, startedAt, timeZone?, sentAt }                       // B1
       → { id, startedAt, completedAt, closed: { id, workoutType, completedAt }[] }   // same clientId: same workout. `closed`: older unfinished ones it ended
GET    /active     → { session: null | { id, workoutType, startedAt, sets: number, lastSetAt: string | null } }                     // B1. Newest unfinished one with a set, or under 12 h old
PATCH  /sessions/:id/complete   { notes?, caption?, privacy, hideBodyweight, tracked, finishedAt, sentAt }                          // B1
       → { id, completedAt, already?: true } | { id, discarded: true }                // discarded: it had no sets. already: finished before, nothing changed
DELETE /sessions/:id            → { id, deleted: true }                                                                             // B1. 404 workout_gone
PUT    /sessions/:id/sets/:uid  { exerciseName, exerciseId?, setNumber, actualReps, weightKg, targetReps?, isWarmup?, rpe?, loggedAt?, editedAt, sentAt }
       → { set: ServerSet | null, stale: boolean }                                    // B2. stale: a newer edit was there; `set` is the one that counts, null = removed
DELETE /sessions/:id/sets/:uid?editedAt=&sentAt= → { removed: boolean, set: ServerSet | null, sessionDiscarded: boolean }           // B2
PUT    /sessions/:id/plan       { plan: LivePlan, sentAt }  → { stale: boolean, plan: LivePlan }                                    // B2
GET    /sessions/:id/live?rev=  → { rev, unchanged: true } | { rev, session: Session & { sets: ServerSet[] } }                      // B2
GET    /lift-info?ids=a,b&except=<sessionId>                                                                                        // B2. 60 ids at most
       → { [exerciseId]: { prev: { setNumber, weightKg, reps }[]; best: { weightKg, reps } | null; times: number; note: { text, pinned } | null } }
PUT    /notes/:exerciseId       { text, pinned, editedAt, sentAt }  → { note: { text, pinned } | null }                             // B2. '' deletes it
interface ServerSet { id; uid; exerciseId: string | null; exerciseName; setNumber; actualReps; weightKg; targetReps: number | null; isWarmup; rpe: number | null; loggedAt: string; editedAt: number | null }
```

| `code` | Status | `message` |
|---|---|---|
| `workout_gone` | 404 | This workout was deleted. |
| `set_invalid` | 400 | says which number: "500 reps is the most for one set." |
| `workout_full` | 400 | 300 sets is the most for one workout. |
| `plan_invalid` | 400 | That plan is too big to save. |

**Limits** (10, 11): reps 1 to 500, weight 0 to 1,000 kg, 300 sets, 60 lifts, 50 rows a lift, notes 2,000 letters, a lift's note 500, caption 300. The old `POST /sessions/:id/sets` and `DELETE /sets/:id` stay for old queues, with the same limits.

**Editing a past workout (20, E's history)** uses the same `PUT` and `DELETE` set calls on a finished one; a set from before v3 has the uid `srv-<id>`. The workout keeps its id, day and end. Taking the last set, or deleting the workout, calls E's `forgetPost` and removes it for good: Undo cannot bring back the last set, so ask first ("That's the last set. Deleting it deletes leg day."). Ranks, records, streak and totals follow because they are worked out from sets. `reward_claims` stay.

## Records: one definition (B1)

`backend/src/workouts/records.ts`, pure. `findRecords(sessions): Map<number, RecordHit[]>` by session id, `RecordHit = { exerciseId: string | null; name; weightKg; reps; e1rm; before: { weightKg; reps; e1rm } }`. A record beats every earlier **working** set by `e1rm()` (by reps when every set is 0 kg), needs an earlier workout with that lift, one per lift per workout. Today history and the summary compare top weight while Home, social and profile compare e1RM, so they disagree. **D and E: call this one.** `personal_records` is only written by hand from now on (setup, `POST /prs`), so **D's Home must stop counting its rows** (`home.service.ts` 381). `getBigThree1RMs` keeps its shape and reads both.

## On the phone

```ts
// '@/lib/offline' (F-B0; the two marked `later` come with B2). All queue first, work with no signal, and take a temp id
queueStartSession(workoutType, workoutPlanId, plan, routineId?): number
queuePutSet(sessionId, set: PutSet): boolean                // false: the phone is full, see "Full" in part 2
queueRemoveSet(sessionId, uid: string): void
queuePlan(sessionId, plan: LivePlan): void                  // later. Only the newest waits
queueCompleteSession(sessionId, finish: FinishPayload): boolean    // false: already finished or already queued (19)
queueBinSession(sessionId): void                            // a running or a past one
queueExerciseNote(exerciseId, text, pinned): void           // later. Until then notes stay on the phone, `lib/api/lift-notes.ts` (F-B5)
materializeSets(sessionId): CachedSet[]                     // each with `uid` and `state: 'saved' | 'waiting' | 'refused'`, plus `reason`
syncState(): { pending; refused; needsLogin; full }   getRefused(): RefusedOp[]   retryRefused(ids?)   dropRefused(ids)
```

- **E:** `queueTags` goes right after `queueCompleteSession`. A refused `tag` or `react` lands in the refused list too; say in its `settled` which refusals are fine to forget (`post_unavailable`).
- **A:** the offline line and the Log out question read `syncState()`. `refused > 0` says "2 sets couldn't be saved" and opens the list: reason, Try again, Throw away. No screen may hide it.
- **Until B1 and B2:** the server ignores `clientId`, `uid`, `startedAt`, `finishedAt`, `editedAt` and `hideBodyweight`, which are sent anyway. So a workout synced late has the server's clock, a changed plan stays on its own phone, and an own lift's set is stored by name only.
- **For other squads' screens:** `useStartWorkout()` is the one way to start (F-B2), `fillBuilder()` puts any list of lifts in the builder (F-B2), `LiftPicker` and `LiftHowTo` (F-B1), `PrivacySheet` (F-B6), `pendingWin()` (F-B7), `RefusedSheet` and `WorkoutDock` (F-B4).
- Storage names, through `readMine`: `reprush_op_v2/<op>`, `reprush_refused_v1/<op>`, `reprush_working_copy_v1/<session>`, `reprush_lift_info_v1`. `reprush_rest_v1` gains `sessionId`, `row` and `startedAt`.

## Needs from others

- **D, for case 16 (parked, with the server):** `GET /ranks/targets?ids=a,b&unit=kg|lb` → `{ [exerciseId]: { rank: Rank | null; next: NextTarget | null } }`, one snapshot for all ids, targets in steps the person can load (2.5 kg or 5 lb), `weightKg` exact, not rounded again. Today each card costs its own snapshot of every set. Until it exists F-B3 calls `ranksApi.lift` for the open card and after its sets sync.
- **D:** `startSession` belongs to B1, which stores `timeZone` (checked with `Intl`). D1 should leave that function alone.
- **E:** `forgetPost` (E1), `queueTags`, `loadTaggable` (E4), `gone` in shared routines (used in B's Phase 2).

# Part 2: Core changes

**Replace these files** with the ones in `contracts/code/`. Together they build, and both checks pass:

| From | To |
|---|---|
| `offline-core.ts` | `frontend/src/lib/offline/core.ts`. Includes A's five edits from `accounts.md` |
| `offline-workout.ts` | `frontend/src/lib/offline/workout.ts`. Includes A's edits. F-B0 changes it |
| `atomic-saver.ts` | `backend/src/common/atomic-saver.ts` |
| `outbox-core.mjs`, `outbox-workout.mjs` | `tools/checks/` |

Put A's `account.ts` in first: it already has `namesMine` and the logout rule this queue needs. `accounts.md` lists the edits to the files around it. Delete `tools/checks/offline-split.mjs` and `fixtures/offline-old.ts`: the behaviour changes on purpose, and their own header says to retire them then.

```ts
// lib/offline/index.ts, instead of the './core' line
export {
  dropRefused, flushOutbox, getRefused, pendingCount, resolveSessionId, retryRefused, startAutoSync, subscribe, syncState,
} from './core';
export type { RefusedOp } from './core';
// with F-B0 also, from './workout': queueBinSession, queuePutSet, queueRemoveSet

// lib/offline/social.ts, first line of queueReaction, and import `removeOps` instead of `getQueue, setQueue`
  // One that was already sent stays: the server may have it, and this one goes after it.
  removeOps<ReactOp & { tries?: number }>((op) => op.kind === 'react' && op.sessionId === sessionId && !op.tries);
```

```ts
// backend/src/app.module.ts: import { atomicSaver } from './common/atomic-saver'; in useFactory:
      useFactory: (config: ConfigService) => {
        const location = join(__dirname, '..', 'database', 'reprush.db');
        return { type: 'sqljs', location, autoSave: true, autoSaveCallback: atomicSaver(location), …the rest unchanged };
      },

// backend/src/common/common.module.ts
export class CommonModule implements OnModuleInit {
  constructor(private db: DataSource) {}
  /**
   * TypeORM wraps every save in a transaction, and sql.js has one connection for everybody. When one
   * request's save failed (a duplicate key is enough), its rollback also undid a set another request had
   * just been told was stored. Single statements need no transaction, so there are none.
   */
  onModuleInit() { (this.db.driver as { transactionSupport: string }).transactionSupport = 'none'; }
}
```

Measured on a 1.7 MB database: a refused insert beside a normal save lost the normal one in 256 of 400 runs; with this, 0 of 400. 60 saves at once took 55 ms.

## The four flaws, and what happens now

| # | Rule | Check |
|---|---|---|
| 1 | **Waits, and everything behind it waits:** no answer, 401, 408, 409 (also `in_progress`), 425, 429, any 5xx, and any answer that is not our own JSON (a gym's login page, Cloudflare). 401 also sets `needsLogin`; nothing is sent until the login is back. **Done:** a refusal the op calls `settled`, such as deleting what is gone. **Refused:** every other 4xx, and a 5xx after 10 tries over an hour. A refused op moves to `reprush_refused_v1/<op>` with the server's words, holds up nothing, and stays until the person taps Try again or Throw away | `outbox-core.mjs`: "401 keeps the set…" and six more statuses, "a 403 page that is not our server", "a refused set is listed with its reason…" |
| 2 | Every op has its own storage name and leaves by its id. `tries` is stored **before** sending: un-ticking a set with no `tries` drops it, any other gets a real delete queued behind it | "the set in flight is un-ticked and another ticked", `outbox-workout.mjs`: "un-ticked while it is being sent" |
| 3 | One tab sends at a time, with `navigator.locks` (`ifAvailable`). Without locks two tabs may send one op twice: the second gets 409 and keeps it, asks again, and gets the stored answer. One name per op also ends the lost update when two tabs add at once | "two tabs flush and add at once", with and without Web Locks |
| 4 | `write` and `enqueue` return `false`. Old finished workouts are thrown away first; if that is not enough the op is held in memory, still shown and still sent, and stored as soon as there is room. **The page shows**, until `syncState().full` is false: "Your phone is full. Your last sets aren't saved on it yet. Keep this page open, or free some space." | "full phone: …", twice |

**Keys and old queues.** A key lives 30 days, a queue can be older. `clientId` and `uid` on the rows are the second guard: any write can be sent again at any age.

**A start answered without a number for `id`** (a key from before the change) is never mapped. The phone looks for its workout among the open ones (same name, not known here, begun nearest). None there means the server never got that far, so it starts again under a new key. If the lookup fails too, all of it waits. Checks: the first three drills in `outbox-workout.mjs`. Once B1 lands it simply starts again under a new key, because `clientId` gives the same workout.

**One hole left in the interceptor:** the key is stored before the write runs. If the Pi stops in between, the row stays without an answer and the replay says `duplicate: true` for a set that was never stored. F-B0 treats such an answer to a workout write as "not known" and looks for the set on the server, and if it isn't there sends it once more under a new key. Bodyweight, reactions and claims keep the hole; storing the key together with its answer after the write would close it, since `running` already covers the time in between.

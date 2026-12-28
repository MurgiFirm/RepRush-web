# P1-B3: the live workout's logic, without a screen

> **Build this now.** Pure frontend logic, needs no server change and nothing from the kit. F-B0 comes next.

**Goal.** Everything the workout screen decides (which set belongs where, what a tick saves, what may be ticked, when a rest ends) becomes small pure functions with checks. The screen (F-B3) then only draws.

**Order.** Needs nothing but the contract. **Beside:** B1 and B2. Nothing uses it until F-B0 and F-B3, so it cannot break the app.

## Read first

- `docs/v3/contracts/workout.md` part 1, "What is true".
- `frontend/src/app/workout/session/[id]/page.tsx` 45–63 (plan shape), 203–259 (finding a set, `commit`), 295–419 (rows, warm-up, swap, add), 959–985 (ghost values).
- `frontend/src/lib/set-rows.ts`: what moving rows costs today. With a `uid` per row it costs nothing; F-B3 deletes the file.
- `frontend/src/lib/units.ts` 46–97. `frontend/src/components/workout/rest-timer.tsx` 40–116.
- `backend/src/workouts/generator.ts` 72–98: the same plan on the server.

## Build

All in `frontend/src/lib/workout/`, no React, no storage, no `Date.now()` inside: time and new ids come in as arguments. Import types only, and `./` files with no `@/`, so Node can run them.

**`types.ts`**

```ts
export interface PlanRow { uid: string; setNumber: number; isWarmup: boolean; targetReps: number; weightKg: number | null }
export interface PlanCard { uid: string; exerciseId: string; name: string; primaryMuscle: string; equipment: string; mechanic: 'compound' | 'isolation' | null; restSec: number; sets: PlanRow[]; fromHistory: boolean }
export interface LivePlan { title: string; exercises: PlanCard[]; editedAt: number; [other: string]: unknown }
export interface DoneSet { uid: string; id?: number; exerciseId?: string; exerciseName: string; setNumber: number; actualReps: number; weightKg: number; targetReps?: number; isWarmup?: boolean; rpe?: number; loggedAt?: number; editedAt?: number }
/** What is typed but not ticked. Text as typed, in the unit it was typed in. */
export interface Draft { weight?: string; reps?: string; unit: 'kg' | 'lb'; at: number }
export interface WorkingCopy { v: 1; sessionId: number; plan: LivePlan; drafts: Record<string, Draft>; focus: { row: string; field: 'weight' | 'reps' } | null; notes: string; notesAt: number; tab: string; at: number }
```

**`plan.ts`**. Every edit returns a new plan with `setNumber` running 1, 2, 3 in each card and `editedAt: now`; an edit that changes nothing returns the same object.

- `ensureUids(plan)`: cards and rows without one get `x<card>` and `x<card>r<row>` by position. The same plan gets the same ids on every phone. Keep existing ones, and keep all unknown keys. Bad or missing `exercises` gives `[]`.
- `addCard(plan, lift, uid, now)` (3 rows, reps = middle of `repMin` and `repMax`, no weight; the same lift again is fine), `removeCard`, `moveCard(plan, cardUid, to)`, `addRow(plan, cardUid, uid)` (copies the last working row), `addWarmup` (after the warm-ups there are; half the first working weight to the nearest 2.5 kg, 4 more reps, 12 at most), `removeRow` (the last row stays), `setRest` (15 to 600).
- For Undo and set options: `putRowBack(plan, cardUid, row, index, now)`, `putCardBack(plan, card, index, now)` (nothing happens when that uid is there already), `setWarmup(plan, rowUid, on, now)` (a warm-up moves to the end of the warm-ups, a working set to the start of the working rows).
- `swapCard(plan, cardUid, lift, uid, done, now)`: rows with a ticked set stay on the old card; the new card comes right after with the remaining rows, new uids, weights empty, reps kept. No ticked rows: the new card takes the old one's place. All ticked: the new card gets one row.
- `removeCard(plan, cardUid, done, now)`: ticked rows stay (they happened), the card goes only when it has none.
- `bind(plan, done): { cards: { card, rows: { row, set: DoneSet | null }[] }[]; orphans: DoneSet[] }`: a set belongs to the row with its `uid`. Else, for sets from before v3 (`srv-…`), the first free row of that lift with the same `setNumber`. Else it is an orphan. `adopt(plan, orphans, now)` gives orphans a row on the first card of that lift, or a new card at the end, with the set's own `uid`. **A set is never hidden.**

**`rules.ts`**

- `readNumber(text)`: comma or point, spaces ignored, null when it is not a number ("", ".", "5.5.5").
- `setFrom(row, card, draft, unit, isBodyweight)`: what a tick saves. Nothing typed for weight: `row.weightKg` as it is, never turned into lb and back (`100 kg` stays 100). Typed `0` is 0, not "nothing". lb to kg by 0.45359237, rounded to 0.01. Draft typed in the other unit is read in **its** unit. Reps: typed, else `targetReps`.
- `checkSet(set, card, best): { ok: true } | { ok: false; why } | { ask: string }`:
  - reps empty, 0 or not whole: "Add your reps first."
  - no weight at all on a lift that is not bodyweight: "Add a weight first." Typed 0 is fine there too.
  - over 500 reps or 1,000 kg: "500 reps is the most for one set.", "1,000 kg is the most for one set." (in lb: "2,204 lb").
  - ask when not a warm-up and weight is over 1.5 × `best.weightKg`, or over 400 kg with no best; or reps over 50: "1,100 kg, really?", "120 reps, really?" In the person's unit, thousands with a comma.
- `reads(set, card, unit)`: "8 reps" at 0 kg on a bodyweight lift, "+10 kg × 8" with weight on one, else "100 kg × 5" (10).
- `finishState(cards, drafts)`: `{ kind: 'nothing' }`, or `{ kind: 'unticked', rows }` for unticked rows with something typed that would pass `checkSet`, or `{ kind: 'ready' }` (8, 9). Ghost numbers alone are not typed.
- `isStale(startedAt, lastSetAt, now)`: over 3 h since the last set, or since the start when there is none (7). `finishTime(startedAt, lastSetAt)`.

**`rest.ts`**

- `interface Rest { startedAt; endsAt; totalSec; sessionId; row: string | null }`.
- `restLeft(rest, now)`: whole seconds, never under 0, never over `totalSec`. `now` before `startedAt` (the clock was turned back) gives `totalSec`.
- `clockJump(wallBefore, wallNow, steadyBefore, steadyNow)`: ms the clock moved beyond real time, 0 when under 5 s. `shift(rest, ms)`. Midnight needs nothing: all times are ms (23).

**`merge.ts`**

- `mergeRemote(copy, remotePlan, now): { copy; changed: boolean }`: the plan with the later `editedAt` wins whole. Drafts on rows that still exist stay; drafts on rows that are gone are dropped; focus on a gone row becomes null.
- `sameNumber`, `nextEdit(prev, now)` = `Math.max(now, (prev ?? 0) + 1)`: a second edit in the same ms, or after the clock went back, still counts as newer.

**`tools/checks/workout-logic.mjs`**: imports these files with `node --experimental-strip-types` and runs one named check per bullet above. Export `__selfcheck` from `plan.ts` and `rules.ts`; the script runs them. Leave `/kitchen-sink` alone, squad A is rebuilding it.

## Edge cases

**2** edits keep every ticked set. **5** `mergeRemote`, `nextEdit`. **7, 8, 9** `isStale`, `finishState`. **10, 11** `checkSet`. **12** warm-ups never asked about. **15** two cards of one lift keep their own sets. **21** `bind` needs only a name. **22, 23** `restLeft`, `clockJump`.

## Prove it

`node --experimental-strip-types tools/checks/workout-logic.mjs`: every line `ok`, under a second. It must include: swap with 0, 1 and all rows ticked; remove a middle row and see the sets below keep their own numbers' weights; one lift on two cards; `adopt` of a set whose card another phone removed; 135 lb typed and read back as 135; 100 kg planned and ticked by an lb person saves exactly 100; "82,5"; a rest with the clock an hour back and an hour ahead. Then `bash tools/check.sh quick`.

## Not in this piece

Storage, the queue, any page.

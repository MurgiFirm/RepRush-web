# F-B3: the live workout and its keypad

Screens: `session`, `keypad`, `leave`, `nosets`, and set options (warm-up, effort, delete) from PLAN section 6.

**After:** F-B0, F-B1, F-B2, F-D0 (`ranksApi.lift`). **Kit used:** A2 `Button IconButton Card ListRow ChipRow SwitchRow`; A3 `Screen Sheet Dialog ask toast ErrorState Bone useGo useOnline`; A4 `SetHead SetRow RankToBeat RankPlate useFormat clock parseNum`; A6 `usePrefs`.

**Goal.** Log a set in two taps, with numbers from last time already there. Whatever happens to the phone, the screen comes back exactly as it was.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `F-B0-phone-plumbing.md`, "Build": the functions this screen stands on. `frontend/src/lib/workout/*`: all decisions are there. If you are about to write a rule in a component, look there first.
- `frontend/src/app/workout/session/[id]/page.tsx`: what the old page does. You replace it whole.
- `docs/v3/contracts/kit.md`, "Game parts": `SetRow` gives `onCell`, `onTick`, `onRemove`.
- The look: `screens-a.js` 67–77 (`exCard`, `head`, `session`, `keypad`); `screens-c.js` 58 `leave`, 59 `nosets`. `preview/train.png`.
- `backend/src/workouts/workouts.service.ts` 379–399: "previous" can be **this** workout's own sets once one has synced.

## Build

### `app/(tabs)/workout/session/[id]/page.tsx`

The address may hold a temp id (below 0) for ever: resolve it with `resolveSessionId` on every read and **never change the address**, or the page remounts under a thumb. Delete `app/workout/session/`.

Open: `loadWorking(id)`; else the cached workout's plan; else `openUnfinished(id)`. Then `setActiveSession`. Read again on `subscribe`, `subscribeWorking` and `subscribeActiveSession`. Rows come from `bind(plan, materializeSets(id))`; orphans go through `adopt` into the working copy. No copy of plan, drafts or sets in React state. **Call `pinRows(plan, materializeSets(id))` before `adopt` and before every plan edit** (moving a card too): sets this phone did not tick are matched by number, and an edit without it moves them to another row. Effort picked on an unticked row is kept in `Draft.rpe`.

- Loading: `Bone`s. Offline and unknown here: `ErrorState` "this workout", with **Home**.
- Finished already: `replace` to `/workout/summary/<id>?step=1`. Not found: `EmptyState` `sad`, "This workout is gone.", "It was binned, maybe on another phone.", **Back to Train**.

### Header, `top` of `Screen`

64 px: `down` icon button "Leave the workout", then the time since `startedAt` in `t-d2` (`clock()`, from the clock and never counted), then a small button **Finish**. While a rest runs it is a `rush` bar with `ink` text, "Rest 1:26", under the notch too.

| Tap | Goes |
|---|---|
| `down`, no rest | the Leave question |
| `down`, resting | `/home` at once, with the rest bar docked there |
| **Finish** | "Finishing" below. Also while resting: a button called Finish finishes |

The phone's own Back just leaves the page. Nothing is lost: it is the same as Pause.

### Cards, `components/workout/session/lift-card.tsx`

- One card is open; the others are `ListRow`s with name and "2 of 3 sets", `down`. Tap opens one and closes the other. First open: the card with `focus`, else the first with an unticked row.
- Open card: boxed dumbbell, name in `t-d3`, "Rest 2 min", `more` → lift options. Until F-B5: `LiftSwap`, which has rest and remove.
- `RankToBeat` when `showRankStrip` is on and there is something to beat, see below.
- `SetHead` and a `SetRow` per row. `last`: that set number from last time, "110 × 3", else "–". `weightless` for bodyweight lifts with nothing added; tapping "Add weight" in set options brings the column back. Weight and reps: the draft, else the ticked set, else the plan's number, else empty. `state`: `done` when ticked, `active` for the focus row.
- **Add set** (`line`, small): `addRow`, copies the last row, moves the keypad there if it is open. At 50 rows: disabled, `why` "50 rows is the most for one lift."
- All rows ticked by a tick just now: the card closes and the next one with unticked rows opens, wrapping round to one skipped earlier.
- After the last card: **Add exercise** (`line`) → `LiftPicker` → `addCard`, open it, scroll to it.

### Ticking, `components/workout/session/use-session.ts`

`tick(row)`:
1. `setFrom`, then `checkSet`. `ok: false`: `feel('no')`, `toast(why, { bad: true })`, keypad opens on the missing number. `ask`: `ask({ pose: 'face-shock', title: '1,100 kg, really?', body: 'Your best is 110 kg.', yes: 'Yes, log it', no: 'Fix it' })`.
2. `queuePutSet` with `loggedAt` now, `editedAt` from `nextEdit`; clear the draft; `void flushOutbox()`.
3. `cue('set', 35)`. Not a warm-up and `autoRest` on: `startRest(card.restSec, id, row.uid)`.
4. `nextAdvancesSet` on: focus goes to the next unticked row (its red border). The keypad reopens on it only when no rest started. Off: focus is cleared.

`untick(row)`: the numbers go back into the draft, `queueRemoveSet`, `endRestOf(row.uid)`, `toast('Set 2 un-ticked.', { undo })`. `removeRow(row)`: `removeRow` in the plan, `queueRemoveSet` if ticked, `endRestOf`, `toast('Set 2 is gone.', { undo })`. Undo puts the row back at its place and the set back with the same `uid` and a newer `editedAt`.

Changing a ticked set: tap a number, type, and on Next or on closing the keypad the new numbers go through `checkSet` and `queuePutSet`. Not valid: the old ones stay and the toast says why. No new rest.

### Keypad, `components/workout/session/keypad.tsx`, in `foot` of `Screen`

- Four rows of four, 56 px: `1 2 3 +2.5`, `4 5 6 −2.5`, `7 8 9 copy`, `. 0 delete Next`. Steps come from `useFormat().step` (5 for pounds); for reps they are +1 and −1 and the dot is off. Holding a step key speeds up as `Stepper` does.
- Line above, 44 px targets: for weight "Total weight, bar included." → how to log; "20 bar + 45 a side = 110." → plates, only when `equipment` is `barbell` (17) and the number can be loaded. Then `edit` "Use the phone’s keyboard" and `more` "Set options". Until F-B5 those two texts are plain text. For dumbbells: "The weight of one dumbbell." For bodyweight: "Only what you add." For reps over 12: "Ranks count up to 12 reps. Go heavier to climb."
- The number shown when it opens counts as selected: the first digit replaces it, delete empties it, a step changes it. Most 7 letters, one dot, two places. Every press is `change()` into `drafts` at once (1, 26), with the unit it was typed in.
- `copy`: the same set from last time, both numbers. Nothing from last time: the row above.
- **Next**: weight → reps; reps → `tick`. Weightless rows start on reps.
- Phone's keyboard: a real `TextField` `decimal` in the pad's place, comma allowed, Enter is Next.
- A real keyboard: digits, `.` and `,`, Backspace, Enter, Esc closes, arrows change field and row. The pad's keys have names: "2.5 kg more", "Same as last time".
- Tapping outside a cell or swiping down closes it. It never covers the active row: scroll the row above it.

### Set options, `components/workout/session/set-options.tsx`

`Sheet` "Set 2" (or "Warm-up"): `SwitchRow` **Warm-up**, "Doesn’t count for ranks, records or volume" → `setWarmup`, and a ticked set is sent again. Effort when `effort` is not `off`: `ChipRow` "Reps in reserve" 0, 1, 2, 3, 4+ or "RPE" 6 to 10. Stored as RPE: reserve n is `10 - n`. A row without a tick keeps it in the draft. **Add weight** for bodyweight lifts. **Delete set** (`line`) → `removeRow`. Dismissing keeps all changes.

### Last time and the rank to beat, `lib/workout/lift-info.ts`

`useLiftInfo(ids, sessionId): Record<id, { prev: { setNumber; weightKg; reps }[]; best: { weightKg; reps } | null; rank: Rank | null; next: Next | null }>`, saved as `reprush_lift_info_v1` and shown from there first.

- `workoutsApi.getPrevious(id)` for all lifts, three at a time. An answer whose `sessionId` is this workout is ignored and the saved one stays. `best`: the heaviest in `prev` or in one `getPRs()` call, by name (`exerciseType` there).
- `ranksApi.lift(id, user)` only for the open card, and again when a set of that lift changes from waiting to saved (16). Own lifts: never.
- Strip, when `nextState` is `climbing`: "Do this for Gold III", target `targetWords(next, unit)`, `progress` as given (0 to 100). A tick that beats it (`weight × (1 + min(reps, 12) / 30)` is as much or more; for bodyweight lifts both numbers are) fills the bar at once and says "You just hit Gold III." until the new answer comes. `top`: "Nothing left to beat. Olympian." `needs` and `unranked`: no strip.

### Finishing

`finishState`: **ready** → `/workout/finish/<id>`. **nothing** → `Dialog` `face-shock` "No sets logged.", "An empty workout doesn’t count towards your streak or ranks. Tick at least one set first." **Log a set** closes and focuses the first row; **Leave without saving** (`line`) → `queueBinSession`, `/home`. **unticked** → `Dialog` `face-grit` "2 sets typed, not ticked.": **Tick them and finish** (each through `checkSet`; one that fails stops there, open on it), **Leave them out** (`line`), **Go back** (`quiet`).

Leave question, `Dialog` `sad` "Leaving already?", "Pause and come back later, or bin it. Binning deletes the 5 sets you logged." (none: "Nothing logged yet."). **Pause it** → `/home`, still running. **Bin this workout** (`line`) → `queueBinSession`, `/home` with `replace`, `toast` "Leg day is binned." **Keep lifting** (`quiet`).

## Edge cases

**1, 2, 26** all in the working copy. **3** every step without signal. **8, 9** finishing. **10, 11** `checkSet`. **12** warm-ups. **13** Undo. **15** sets stay with their card. **16** strip. **17** plate line only for a barbell. **21** a lift with no catalog entry: name, no strip, no how-to. **92** a double tap on a tick is one tick. **95, 96, 100, 101.**

## Prove it

On 4120, 390 and 320 px, Ink and Chalk:
1. Type 112.5 and no tick, kill the tab, reopen: 112.5 is there, on the same row.
2. Add, remove, swap with two ticked sets, reload: all as left. The ticked sets are on the old lift.
3. Tick, un-tick, Undo, then look in the database or History after Finish: one set.
4. Offline from the builder to the Finish page, then online: `GET /workouts/sessions` has one workout and the right sets.
5. The same lift on two cards, one set each: each shows its own.
6. "1100" asks; "0" reps is refused; a pull-up with 0 kg reads "8 reps".
7. In pounds: 135 stays 135 after a reload.
8. Weight, reps, Enter with a real keyboard, no mouse, for a whole lift.
9. A strong set: the strip fills at once, then shows the next rank after sync.
10. `bash tools/check.sh`: ALL CHECKS PASS.

Delete, when nothing else uses them: `queueLogSet`, `queueDeleteSet`, `setSessionNotes`, `lib/set-rows.ts` and its line in `/kitchen-sink` (tell squad A), `components/workout/keypad.tsx` after moving `platesFor` to `lib/workout/plates.ts`.

## Not in this piece

The rest bar with Rep, the dock on other tabs, alerts, messages about sync (F-B4). Lift options, notes, order, plates (F-B5).

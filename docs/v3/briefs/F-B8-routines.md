# F-B8: routines

Screens: `routines`, `noroutines`, `newfolder`, `routine`, `newroutine`, `editroutine`, `sendroutine`.

**After:** F-B1, F-B2 (`useStartWorkout`, `useBuilder`). **Beside:** F-B3 to F-B7. **Kit used:** A2 `Button IconButton Card Chip ListRow TextField SwitchRow CheckRow OptionList`; A3 `Screen BackBar Sheet ask toast Loaded EmptyState Bone useLoad useGo useUnsavedGuard useOnline`; A4 `Avatar SetHead useFormat parseNum`; D `BodyMap`.

**Goal.** Keep the workouts you like, change them set by set, sort them in folders and hand them to a friend.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `frontend/src/app/(tabs)/profile/routines.tsx` and `routine-editor.tsx`: what works today, replaced here. `?view=routines` in `profile/page.tsx` becomes a redirect to `/profile/routines`; F-E5 owns that page, so tell squad E in your report if it isn't merged.
- `frontend/src/lib/api/routines.ts`. `backend/src/profile/profile.service.ts` 752–830 (list and save), 880–962 (folders and share link), 1026–1088. `routine-shape.ts`: 30 lifts, 20 sets, rest 0 to 600 s, note 300; `null` in a set means "whatever you did last time".
- The look: `screens-b.js` 78; `screens-c.js` 143–147. `preview/profile.png`.

## Build

### `lib/workout/routines.ts`

`useRoutines()`: `useLoad('routines', routinesApi.routines)`, one copy for all pages. Every write answers with the whole list: put that in, don't ask again. Helpers: `lengthOf(routine)` in minutes (40 s a set plus its rest, to the nearest 5), `setsWords(sets)`: "4 sets of 6", "3 sets, 8 to 12", "3 sets" without reps. A lift that is gone from the catalog keeps its stored name (21).

### `/profile/routines`

`BackBar` "Routines", parent `/profile`; `end` `plus` "New routine" → `/profile/routines/new`.

- A `Card` per folder: `ListRow` with a boxed `folder`, name, "4 routines", `down`; open ones show their routines. The default one is open and first; what is open is remembered. Then the loose ones under "Not in a folder", without a heading when there are no folders.
- Routine row: boxed dumbbell, name, "Up next" for `nextRoutineId`, else "5 exercises, 50 min" → `/profile/routines/<id>`. **All rows go to the details**, not to the builder as SCREENS.md has for three of them: the same row must do the same thing.
- Folder `more` → `Sheet`: **Use for Train** ("Train picks your next day from here") → `setDefaultFolder`; **Rename** is not there: the server can't; **Share this folder** → the link part of the share sheet, real today; **Stop sharing** when it has a code; **Delete folder** (`line`) → `ask` "Delete Four-day split?", "Its 4 routines stay. They just lose their folder.", `danger`.
- `line` button **New folder** → sheet: `TextField` "Name", 40 at most, **Create folder**. Same name twice: "You already have a folder called that."

**`noroutines`**: `EmptyState` `clipboard`, "No routines yet.", "Build your own, or steal a good one." `foot`: **Make a routine** → new; **Browse programs** (`line`) → `/workout/programs`.

### `/profile/routines/[id]`

`BackBar` with the name, parent `/profile/routines`; `end` `more`.

- `BodyMap` `both`, 250 px: first muscles `main`, helpers `helper`. A `Card` of lifts, "4 sets of 6" → `LiftHowTo`.
- **Start push day** → loads the plan as F-B2's `openRoutine` does, own lifts included, then `useStartWorkout`. Offline: made from the saved routine, with empty weights where the routine has none.
- **Edit** and **Share** (`line`, half each).
- `more`: **Move to a folder** → `OptionList` of folders and "No folder". **Make a copy** → "Push day copy", stays on the new one. **Delete routine** → `ask` "Delete push day?", "Your past workouts stay.", `danger` → list, `toast` "Push day is gone." with Undo, which saves it again as it was.
- Not there: "This routine is gone." with **All routines**.

### `/profile/routines/new` and `/profile/routines/[id]/edit`

One component, `components/workout/routines/routine-form.tsx`. `BackBar` "New routine" or "Edit routine"; parent the list or the details.

- `TextField` **Name**, 60. Empty on leaving: "Give it a name." New: placeholder "Leg day". `ListRow` **Folder** → `OptionList`.
- A `Card` per lift: name, `more` (How to do it, Swap, Rest time, Note, Move up, Move down, Remove), `SetHead` style heads "Set, kg, Reps" and a row per set: number, weight, reps, each a `TextField`-like cell of 44 px with the phone's number keyboard. Empty is allowed and shows "Last"; under the card once: "Leave it empty to use what you did last time." Remove a set: tap its number, "Remove", as in a workout. **Add set** copies the last row; 20 at most.
- **Add exercise** → `LiftPicker`; 30 at most. A new lift comes with 3 sets, reps in the middle of its range, no weight. Order also by dragging the card's head (`Reorder`), with the menu as its twin.
- `foot` **Save**: disabled without a lift, `why` "Add a lift first." → `routinesApi.saveRoutine({ id?, name, folderId, exercises })`. The answer has no new id: find it as the one that wasn't there before. New → list, edit → details, `toast` "Push day saved."
- Weights: typed in the person's unit, kept as typed until saved, `toKg` once. Opening and saving in pounds without a change sends nothing.
- `useUnsavedGuard`. What is typed is also kept as `reprush_routine_form_v1`, so a killed app offers it back: line "You were in the middle of this." with **Start fresh**.
- Offline or failed: stays, "Couldn’t save that. Your changes are still here."

### `components/workout/routines/share-routine.tsx`, "Share push day"

- Friends: `Avatar` 68 in a sideways row from `taggable()` (F-E3), tap to choose with a tick, 10 at most. `TextField` "Say something", 140. **Send** → `routineShareApi.send(id, userIds, note)`, `toast` "Sent to Nia." None chosen: Send is off, `why` "Pick a friend." No friends: that part says "Add a friend to send it to them." → `/friends/add`.
- **Copy link** "Anyone with it can add a copy", and the QR under it (`components/social/qr.tsx` from F-E5; until then the one in `share.tsx`). Phone's share sheet where there is one, else copy, "Copied" for 2 s.
- `lib/api/routine-share.ts`: `send` `// SAMPLE: POST /social/routines/send`, `link(id)` `// SAMPLE: POST /profile/routines/:id/share`. The server only shares **folders** today: `routinesApi.shareFolder(id)` → `{ code, link, name }` is real and used for folders. The sample link is `<this site>/routine/DEMO01`; it opens squad E's "not found" page.

## Edge cases

**15** the same lift twice in a routine. **21** a lift that is gone. **35** names. **88–91** "your routines". **92** Save twice makes one. **93** picker over the form. **94** guard. **100** order by keyboard. **101** "82,5", pounds back and forth.

## Prove it

On 4120, 390 and 320 px, Ink and Chalk:
1. New routine: name, two lifts, one your own, sets of 5, 8 and empty; save; reload: the same.
2. Start it: own lift there, empty set filled from last time.
3. Edit in pounds: 135 stays 135; save without a change sends nothing (network panel).
4. Kill the tab while typing: offered back.
5. Folder: make, use for Train (the builder opens on its next day), share, open the link in a private window, stop sharing, delete: routines are still there.
6. Delete a routine, Undo: back, with every set.
7. No routines: the empty state and both buttons.
8. `bash tools/check.sh`: ALL CHECKS PASS.

Delete the old `routines.tsx` and `routine-editor.tsx`, and `exercise-picker.tsx` if it has no user left.

## Not in this piece

Programs (F-B9). A routine from a friend (`gotroutine`, E). The shared-folder page (`/routine/[code]`, E).

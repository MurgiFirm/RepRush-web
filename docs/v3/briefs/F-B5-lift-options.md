# F-B5: lift options, rest, order, notes and plates

Screens: `exmenu`, `restedit`, `reorder`, `exnote`, `platecalc`, `howtolog`.

**After:** F-B3. **Beside:** F-B4, F-B6. **Kit used:** A2 `Button Chip ChipRow Card ListRow SwitchRow IconButton TextField Stepper`; A3 `Sheet Dialog toast useGo`; A4 `Say useFormat clock`; A6 `usePrefs`.

**Goal.** Everything you can do to one lift in the middle of a workout, without leaving the page. And a bar you can load without doing sums.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `F-B3-live-workout.md`: the card, `use-session.ts`, the keypad's top line. `frontend/src/lib/workout/plan.ts`: `moveCard`, `setRest`, `swapCard`, `removeCard`, `putCardBack`.
- The look: `screens-c.js` 51 `exmenu`, 52 `restedit`, 53 `reorder`, 54 `exnote`, 55 `platecalc`, 56 `howtolog`.
- `platesFor` in `frontend/src/lib/workout/plates.ts` (moved there by F-B3).

## Build, all in `components/workout/session/`

### `lift-menu.tsx`, "Back squat"

The card's `more` opens this now instead of `LiftSwap`. Rows: **How to do it** → `LiftHowTo`. **Swap it**, "Rack taken?" → `LiftSwap`. **Rest time**, "2 min" → `RestSheet`. **Change the order** → `ReorderSheet`. **Add a note** ("Your note" and its first words when there is one) → `NoteSheet`. Under the card, `line` **Remove from workout**.

- Each opens on top; closing it lands back in the workout, not in the menu: close the menu first.
- **Swap** calls `swapCard`: ticked sets stay on the old lift, which stays; the new one comes right after with the rest. Say so once: `toast` "Your 2 back squat sets are kept."
- **Remove** calls `removeCard`. Nothing ticked: gone, `toast` "Leg press is out." with Undo (`putCardBack`). Some ticked: the open rows go, the ticked ones stay, "Leg press keeps its 2 sets." with Undo. A lift with every set ticked: **Remove** asks, `danger`: "Remove leg press?", "Its 3 sets go too.", then `queueRemoveSet` for each, with Undo for 5 s as well.
- An own lift: How to is there and shows its muscle. A lift nobody knows any more (21): How to is hidden.

### `rest-sheet.tsx`, "Rest time"

`<RestSheet open onClose value scope: 'lift' | 'default' onSave={(sec, everywhere) => void} />`, `art` Rep `drink`. The number in `t-d0`, `ChipRow` 1:00, 1:30, 2:00, 3:00, and `IconButton`s −15 s and +15 s beside the number; 0:15 to 10:00. Card: **Start by itself**, "When you tick a set" → `autoRest`, at once. **Use for every exercise** (only `lift`): on Save every card in this workout gets it, and `defaultRest`. **Save**.

- Saved while this lift's rest is running: the running rest keeps its end. The next one uses the new time.
- Put it in place of the small one F-B2 made, in `LiftSwap`, the filters sheet (`default`) and tracker settings (`default`).

### `reorder-sheet.tsx`, "Order"

`Say` `face-grit` "Big lifts first. Trust me." framer-motion's `Reorder` in a `Card`: boxed dumbbell, name, "2 of 3 sets", drag handle (`list`). Drag from the handle only, so the sheet still scrolls. **Move up** and **Move down**: two `IconButton`s on the row that is focused or tapped (`down`, and `down` turned round). Every move is `change(moveCard)` at once, and is said aloud: "Leg press, 2 of 5". "Hold and drag to move a lift." **Done** closes. No question on closing: there is nothing unsaved.

### `note-sheet.tsx`, "Note to self"

`TextField` `lines={4}` `max={500}`, placeholder "Belt on third hole." `SwitchRow` **Show it next time**, "Pinned to Back squat", on by default. **Save note**. Empty and saved: the note is gone, `toast` "Note deleted." with Undo. `dirty` while different.

- `lib/api/lift-notes.ts`: `liftNotesApi.all(): { data: Record<exerciseId, { text; pinned; editedAt }> }` and `.save(exerciseId, { text, pinned })`. `// SAMPLE: GET /workouts/lift-info and PUT /workouts/notes/:exerciseId`. They keep notes in `reprush_lift_notes_v1` with `readMine` and `writeMine`, so they work offline and survive a reload. They stay on this phone until the backend piece P1-B2.
- Key for a lift without an id: `name:<lower case name>`.
- **Who reads it:** a pinned note shows on the open card under the name, in `bubble` colours, two lines, tap → this sheet. An unpinned one only in the menu row, and only in the workout it was written in (`sessionId` is kept with it).

### `plate-sheet.tsx`, "Load the bar"

- Opens from the keypad's "20 bar + 45 a side = 110." Only for `equipment: 'barbell'` (17).
- The total in `t-d0`; "20 kg bar, 45 kg each side". The bar drawn: grey sleeve, then the plates of one side, heaviest inside, height by weight, 38 px wide, narrower from the 5th on; number on each, two sides never drawn. Same weights stand beside each other. `role="img"`, "25, 15 and 5 on each side".
- `ChipRow`: 20 kg bar, 15 kg bar, No bar. In pounds: 45 lb bar, 35 lb bar, No bar. Remembered per lift as `reprush_bar_v1`.
- Plates per side: kg 25 20 15 10 5 2.5 1.25; lb 45 35 25 10 5 2.5. **Real plates of that unit, never converted.** Plenty of each.
- `nearest(total, bar, plates): { below: number | null; above: number }` in `plates.ts`: when the total can't be made (18): "101 kg can’t be loaded." and two buttons **100 kg** and **102.5 kg**. Lighter than the bar: "That’s less than the bar." with the bar's weight as the only button.
- `IconButton`s − and + go to the next loadable weight. **Use 110 kg** writes it into the draft of the row and returns to the keypad on reps.
- Two people, two units: the sheet is in the unit the draft was typed in.

### `how-to-log.tsx`

`Dialog` `clipboard`, "Log the whole lot.", "Count the bar too. A 20 kg bar with 10 kg on each side is 40 kg. For dumbbells, log the weight of one." In pounds: "A 45 lb bar with 25 lb on each side is 95 lb." **Got it**. Opens from the keypad's "Total weight, bar included.", and by itself the first time anyone opens the keypad on a barbell lift (`reprush_seen_v1`, `howtolog: true`, shared by later hints). The person's typed number survives it.

## Edge cases

**2** all edits through `change`. **13** Undo. **15** the menu of the second squat card acts on the second. **17, 18** plates. **21, 35** names. **93** sheets over the keypad: Back closes the sheet, the keypad is still there. **100** moving by keyboard.

## Prove it

`node --experimental-strip-types tools/checks/workout-logic.mjs`, with new lines for `plates.ts`: 110 on 20 = 25, 15, 5; 101 → 100 and 102.5; 15 with a 20 bar; 135 lb on 45 = one 45; 47.5 lb → 45 and 50; no bar and 60 = 25, 5 a side.

On 4120:
1. Tick 2 of 4 squat sets, swap for leg press: squat with 2 ticked, leg press with 2 open. Reload: same.
2. Remove a lift with ticked sets, Undo, reload: everything back, sets once on the server.
3. Order by drag and by keyboard, reload: kept.
4. Note, pin, finish, start the same routine again: the note is on the card.
5. Rest 1:30 for every exercise: every card says 1:30, the builder too.
6. Pounds: the plates are 45, 35, 25, never 44.1.
7. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Supersets. Notes on other phones (backend).

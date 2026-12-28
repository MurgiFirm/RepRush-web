# F-D5: the rank calculator

**Needs** F-D0, the kit and the new shell. Beside F-D2, F-D3, F-D6, F-D7. Frontend only.

**Goal.** Type a lift, get a rank, with a proper win when it lands. Save it if you really did it, and look back at what you checked.

**Screens:** `calc` `/ranks/calculator`, `calcresult` `/ranks/calculator/result`, `calchistory` `/ranks/calculator/history`.

## Read first

- `F-D0-answers.md`: "Every Strength screen", `ranksApi.check`.
- `docs/brand-anime/round-3/build/screens-b.js` 46–47, `screens-c.js` 100 and 104. Picture: `preview/ranks.png`.
- `frontend/src/app/(tabs)/ranks/calculator.tsx` 27–150: the featured lifts, the history's shape and storage name, the age sum. Keep all three.
- `backend/src/ranks/ranks.controller.ts` 54–92: `record` stores a real workout with one set. That is why it must run once.
- `docs/v3/contracts/accounts.md`, "Names": `readMine`, `writeMine`. If `frontend/src/lib/account.ts` doesn't exist yet, read and write `localStorage` in one small file, `components/strength/calc-store.ts`, and nowhere else.

## Build

### `components/strength/calc-store.ts`

`Check = { at; exerciseId; name; weightKg; reps; rank; next; saved }`, newest first, 20 at most, name `reprush_calc_history_v1`. `readChecks()`, `addCheck(c)`, `markSaved(at)`. Old rows have no `next`: allow it to be missing. A row that doesn't look right is skipped, not a crash.

### `components/strength/lift-picker.tsx`

`LiftPicker { open, onClose, onPick(exercise), title? }`, a `Sheet`: `SearchField label="Search lifts" recent="lifts"`, your ranked lifts first ("Your lifts"), then the catalogue ("All lifts"), 40 rows and `MoreRows`. Search matches every word in any order. Nothing found: "No lift called “{words}”. Try the muscle instead." Row: name, main muscle and equipment. Lifts from `useCatalog` in `components/workout/exercise-picker.tsx`. F-D6 uses this sheet too.

### `/ranks/calculator`

`BackBar title="Rank calculator" parent="/ranks"`.

- ‹ name ›: `IconButton`s "Previous lift", "Next lift" through the featured lifts, round and round. The name is a button that opens `LiftPicker`; under it "Barbell, back and legs". `?lift=<id>` starts there. The last lift used is kept while the app is open.
- `RepLifting height={236}`, 150 when the window is under 700 high.
- `Stepper` Weight: 0 to 500 kg, step `useFormat().step`, shown in the person's unit, stored in kg. Reps: 1 to 30. Starts on your best set for that lift if it is ranked, else 60 kg or 135 lb × 5; bodyweight lifts start at 0 and the label reads "Added weight". Above 12 reps: "Ranks count up to 12 reps." Weight 0 on any other lift: the button is off, "Put some weight on it."
- `SwitchRow` "Save this rank", "For lifts you did before RepRush". Off at first.
- Foot: "Get my rank", quiet "Past checks" → `/ranks/calculator/history`.
- No bodyweight or sex on the account: the "Two things first" card from `components/strength/needs-card.tsx`, and the button is off. F-D3 makes that card; if it isn't merged, make it there with the words in F-D3, "You".
- **Get my rank:** `check`; with the switch on, `record` right after. Then `addCheck`, then go to the result. If `check` works and `record` fails: show the result unsaved, toast "Couldn't save it. Try Save it below." (`bad`). Offline: off, "Needs a connection."

### `/ranks/calculator/result`

The newest check, from the store. Opened cold with none: replace with `/ranks/calculator`.

`Moment full`, tone of the tier: "Deadlift, 140 kg × 3" in `t-d3`, `RankPlate size={230}` that pops in, "Gold I" as the title, "Next up, Gold II: 145 kg × 4", `Rep pose="face-laugh" height={200}` (120 on short windows). `sfx` and `feel('rankup')` once, on arrival from the calculator, not on reload. Olympian: "There is no next. That's the top." Unranked: grey rays, plate `null`, "Not enough for a rank yet", "Add weight or reps and try again."

Foot: an `IconButton` share → `/share/rank/<exerciseId>`, and the chalk button:

- Not saved: "Save it" → `record` once, `markSaved`, `statsChanged()`, toast "Deadlift saved.", → `/ranks?tab=lifts`. Fails: stays, toast "Couldn't save it. Try again."
- Saved already: "See my lifts" → `/ranks?tab=lifts`.

A quiet "Check another" → `/ranks/calculator`. The phone's Back goes to the calculator with the numbers still in it. Coming back to the result never saves again.

### `/ranks/calculator/history`

`BackBar title="Past checks" parent="/ranks/calculator"`. One divided card: plate 48, name, "140 kg × 3, Today", rank name at the end. Not tappable. Saved ones say "saved" after the day. Empty: `EmptyState pose="idle" title="No checks yet." body="Your last 20 stay here, on this phone."`, "Rank a lift" → `/ranks/calculator`. Foot, quiet: "Clear past checks", asked first: "Clear all 12?", "Saved ranks stay.", yes "Clear them", no "Keep them", `danger`.

**Remove** `(tabs)/ranks/calculator.tsx` and its branch in `(tabs)/ranks/page.tsx`: `?tab=calc` only redirects now.

## Edge cases

- **4, 92** one tap saves once: `record` has no repeat protection on the server, so the button locks until it answers and `saved` is written before leaving. **11** above 300 kg, or above 1.5 times your best on that lift: `ask` "300 kg, really?", yes "Really", no "Fix it".
- **45, 48, 50** as above. **44** checks are per account. **101** "102,5" typed gives 102.5.
- **91** the calculator and past checks open offline. **99** with less motion the plate simply appears, no rays.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

1. `test@reprush.test`: `/ranks/calculator`, deadlift 140 × 3, switch off, Get my rank. The rank equals the old calculator's on `main` for the same numbers. Save it: it is in Lifts, once. Back, forward, reload: still once.
2. Switch on: the result says "See my lifts"; Lifts has it once.
3. DevTools, block `*/ranks/record`: the failure line, and nothing lost.
4. Past checks shows both, one "saved". 21 checks keep 20.
5. `lb`: 315 lb × 5 stays 315 in the result. 320 px, Chalk, 200% text, keyboard only.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

The share card itself (B). A real `next` from the server.

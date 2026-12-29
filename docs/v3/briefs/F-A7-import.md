# F-A7: bring your old workouts

**Two commits.** 1: reading the file, no screen. 2: the screens. **Needs:** F-A2; for commit 2 F-B1 (`LiftPicker`, `useLifts`, `findLifts`). **Beside:** F-A3 to F-A6. Frontend only.

**Goal.** Choose a file from another app, see exactly what will come in, name the lifts we don't recognise, done. **The server can't take an import yet: everything up to the last tap is real, and the last tap says that nothing was added.**

**Screens:** `importdata` `/settings/import`. New, drawn here: matching lifts `/settings/import/match`, the result with undo `/settings/import/[id]`.

## Read first

- `docs/v3/contracts/settings.md`, "Import". `docs/v3/EDGE-CASES.md` 85. `docs/v3/contracts/entities-a.md`: `import_runs`.
- `F-B1-lift-sheets.md`: `Lift`, `useLifts`, `findLifts`, `LiftPicker`. `backend/data/exercises.json`, `aliases`: how old names were mapped.
- The look: `screens-c.js` 160; `preview/profile.png`.

## Commit 1: `lib/import/`, pure, no React

### `csv.ts`: `readCsv(text): string[][]`

Quotes, doubled quotes, line breaks inside quotes, `\r\n`, a byte order mark, blank lines. The separator is whichever of `,` `;` tab appears most in the first line outside quotes. Write it by hand, about 40 lines; no package.

### `read-file.ts`: `readWorkouts(rows, hint): ReadResult`

```ts
type OldSet = { kg: number; reps: number; warmup: boolean; rpe: number | null }
type OldWorkout = { day: string; time: string | null; minutes: number | null; title: string; notes: string | null; lifts: { name: string; sets: OldSet[] }[] }
type ReadResult = {
  source: 'strong' | 'hevy' | 'fitnotes' | 'other';
  workouts: OldWorkout[];                              // oldest first
  names: { name: string; sets: number }[];             // every lift name as written, most sets first
  unit: 'kg' | 'lb' | 'unknown'; order: 'dmy' | 'mdy' | 'unknown';
  left: { cardio: number; empty: number; badDate: number; tooBig: number };
}
hint: { unit?: 'kg' | 'lb'; order?: 'dmy' | 'mdy' }
```

Columns are found by heading, ignoring case, spaces, `_` and anything in brackets, never by position:

| Means | Headings |
|---|---|
| date | date, start_time, workout date |
| title | workout name, title, workout |
| lift | exercise name, exercise_title, exercise |
| weight | weight, weight_kg, weight_lbs, weight (kg), weight (lbs), weight (kgs) |
| unit | weight unit; else taken from the weight heading |
| reps | reps, repetitions |
| kind | set_type, set order |
| length | duration, duration (sec), end_time |
| effort | rpe |
| notes | workout notes, description |

- `strong`: "Set Order" and "Exercise Name". `hevy`: `exercise_title`. `fitnotes`: "Category" and "Weight Unit" or "Weight (kgs)". Else `other`. Date, lift and reps are required; one missing: throw `NotWorkouts` with the headings that were found.
- **These headings are from memory of the three apps, not from files we have.** Ask in your report for one real export of each before launch; the table is the only thing that would change.
- Kind: `W` or `warmup` is a warm-up. `D`, `F`, `dropset`, `failure`, `normal` and numbers are working sets. "Rest Timer" and "Note" rows are skipped without counting.
- Same day, same title and same start time is one workout. No time column: same day and title. Lifts keep their order; the same lift twice in a row joins.
- Dates: `2025-03-04 18:02:11`, `2025-03-04`, `4 Mar 2025, 18:02`, `04/03/2025`, `03.04.2025`. With digits only and no year first: a number above 12 anywhere decides for the whole file; none: `unknown`, read as `hint.order`, else `dmy`. Later than tomorrow or before 1980: `badDate`. They are times on the wall, without a zone: pass them on as they are.
- Weights: a comma as decimal mark. `lb` → kg with 0.45359237, kept to 2 decimals. Unit nowhere: `unknown`, read as `hint.unit`, else the person's.
- Over 1000 kg or 1000 reps: `tooBig`. No reps and no weight: `empty`. No reps but time or distance: `cardio`. Weight empty with reps: 0 kg, which is a bodyweight set.

### `match-lifts.ts`: `matchLifts(names, lifts, before): { name; sets; liftId: string | null; sure: boolean }[]`

`before` is what this person chose earlier (`readMine('reprush_import_names_v1')`). Then: exact name ignoring case, accents and punctuation; then the same after moving "(Barbell)" to the front ("Bench Press (Barbell)" → "barbell bench press"), with "db", "bb", "ohp" as in `findLifts`; then a small table `KNOWN` for the 40 commonest names, each checked to be in `exercises.json`. Those are `sure`. Last, `findLifts(…)[0]` when every word fits: `sure: false`, a suggestion. Else `null`.

Every file has a `__selfcheck()`, run by `tools/checks/import.mjs` against `tools/checks/import/*.csv`. Make the files: Strong with commas and with `;`, Hevy, FitNotes in pounds, one with German commas, one with month first, one with `unknown` order, a shopping list, one with a line break in a note. And one of 20,000 rows made in the check: under 1.5 s in Node.

## Commit 2: the screens

### `importdata`, parent `/settings`

`Say pose="lift-4"`: "Bring your old workouts. I’ll do the heavy lifting." `FileBox size="wide"` `folder` "Choose a CSV file", "From another gym app or a spreadsheet", `accept=".csv,.txt,text/csv,text/plain"` (Android gives CSV files odd types).

- Over 15 MB: "That’s too big for one file. Split it by year." Reading: `RepLifting`, "Counting your sets…", at least one frame before the work starts; the file goes through in pieces of 2,000 rows with a pause, so the phone doesn't freeze. No web worker.
- Not workouts: under the box "I can’t find any workouts in there. It needs a date, a lift and reps in the first row." An `.xlsx` or `.zip` (starts with `PK`): "That’s not a CSV yet. Export it as CSV first."
- Read: a `Card`: `check` "148 workouts found", sub "4 March 2023 to 21 December 2025, 3,204 sets". `ListRow` "3 lifts need matching" → `match`; all known: "All 41 lifts recognised", still tappable. `left`, when any: "12 rows left out: running, or no reps."
- `unit` unknown: "Weights are in" `ChipRow` Kilos, Pounds. `order` unknown: "Dates are" `ChipRow` "4 March 2023", "3 April 2023", which are the file's own first date read both ways. Changing re-reads. **One of each always starts chosen, and the found line shows the result.**
- Already here: `GET /workouts/sessions/history`: a workout on the same day whose set count and total weight differ by less than 1% is a repeat. "9 you already have. We’ll skip those." No signal: "We’ll check for repeats when you import."
- `foot` **Import them**, "Import 139 workouts". While lifts are unmatched it goes to `match` first. Offline: disabled, `why` "This one needs a signal."
- The plan is in a module variable, so `match` and Back keep it. A reload starts over: files are easy to choose again. `useUnsavedGuard` once a file is read.

### Matching lifts, `/settings/import/match`, parent `/settings/import`

`Say pose="clipboard"`: "What did they call these?" First the unmatched and the not `sure`, most sets first; then "Recognised" folded shut behind `ListRow` "38 more".

- Row: the old name in quotes, "in 214 sets"; below it `swap` with our lift, or "Pick a lift" in `rush-text` → `LiftPicker title="What’s “Flat BB”?"`, which can also create one. A suggestion shows "Is it barbell bench press?" with small buttons "Yes" and "Pick another".
- `more`: "Leave this lift out". Then it shows struck through, "Left out", "Put it back".
- `foot` **That’s all of them**, off with `why` "2 still need a lift." and beside it `quiet` "Leave the rest out". Back to `importdata`.
- Each choice is remembered in `reprush_import_names_v1`, for the next file.
- No plan (opened cold): replace with `/settings/import`.

### The result, `/settings/import/[id]`, parent `/settings`

After **Import them**: `importApi.run(plan)`, sent in parts of 50 workouts with one `importId`, `Progress` "50 of 139". A part that fails: "50 of 139 are in. The rest didn’t go through.", **Carry on**, which starts at the part that failed.

- Done: `Rep trophy` 280, "139 workouts. Impressive.", `TileRow` workouts, sets, lifts. "They count for your history and records. They don’t earn XP, Spark or streaks." **See my history** → `/profile/history`. `line` **Undo this import** → `ask` `face-shock`, "Take them all out?", "139 workouts go again. The ones you logged here stay.", yes "Take them out", no "Keep them", `danger`.
- Undone: "Taken out." and "Nothing left of it. Your own workouts are all here."
- Opened later (from history's "Imported" label): date, file name, counts, undo. Unknown id: `notFound()`.

### Until the server can

`lib/api/import.ts`, `importApi.run`, `.get`, `.undo`, each `// SAMPLE:` with the path from the contract. `run` answers with the real counts of the plan and `sample: true`, and while that is there the result page shows **"Nothing was added yet: this part of the server isn’t built."** in the place of the sentence on records, and "See my history" is `line`. Nothing is written to the queue, the history or any cache. An import that looks done and isn't would cost someone their old app.

`settings/page.tsx`: the row `folder` "Import data" → `/settings/import`.

## Edge cases

**85** all of it. **15** the same lift twice in a workout. **21** a chosen lift that is later gone. **35** Bangla and emoji names. **88–91** offline: reading and matching work, importing says so. **92** one import per tap. **93** Back from the result never starts it again: `replace`. **94** guard. **101** pounds, commas.

## Prove it

```bash
node tools/checks/import.mjs          # import ok, under 3 s
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

390 px, Ink and Chalk, with the files from `tools/checks/import/`:

1. Strong: right counts against the file, `unit` and `order` not asked. FitNotes in pounds: 225 lb shows as 102.06 kg in the plan; with units on pounds the total is in pounds.
2. The `unknown` file: both questions; change the date order: the range changes.
3. Shopping list, an `.xlsx`, a picture renamed to `.csv`: their words, no console error.
4. Match one lift, leave one out, choose the same file again: remembered.
5. 20,000 rows: the page stays scrollable, read within 3 s with 4× CPU slowdown.
6. Export your own first two workouts of `test@` by hand into a file: "2 you already have."
7. Import: the honest line; `GET /workouts/sessions/history` has as many as before.
8. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Saving and undoing on the server. Zip or Excel files. Bodyweight and measurements from other apps. Exporting (F-A4).

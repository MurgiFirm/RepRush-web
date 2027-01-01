# F-B9: programs

Screens: `programs`, `program`.

**After:** kit A2 to A4, F-B1. **Beside:** everything else; small. Do it before the owner sees F-B2, because the chooser links here. **Kit used:** A2 `Button Card ListRow`; A3 `Screen BackBar Loaded Bone ask toast Sheet useLoad useGo`; A4 `Say StatTile TileRow Money`.

**Goal.** Pick a ready-made plan, see every day of it, and get your own copy to change.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `backend/src/workouts/routine-packages.ts`: **there is one program**, `pkg.ulppl6`, free, six days, no pictures, weeks or minutes. The three in the design don't exist. `profile.service.ts` 815–890: list and claim. Claiming one you have answers 400 "You already have that program".
- `frontend/src/lib/api/routines.ts`: `routinePackages`, `claimPackage`.
- The look: `screens-c.js` 43, 44. Pictures: `docs/brand-anime/round-3/mood/`.

## Build

### `lib/api/programs.ts` and `lib/sample/programs.ts`

```ts
type Program = { id: string; name: string; tagline: string; about: string; level: string; weeks: number | null; daysAWeek: number; minutes: number; price: number; owned: boolean; picture: string | null; days: { name: string; focus: string; lifts: { name: string; exerciseId: string | null; sets: number; reps: string }[] }[] }
programsApi.all(): Promise<{ data: Program[] }>
programsApi.add(id: string): Promise<{ data: { folderId: number | null } }>
```

- `all`: the real packages first, turned into this shape. `lifts` have only names today: `exerciseId` by exact name from the catalog, else null; sets and reps `// SAMPLE: sets and reps in GET /profile/routine-packages`, 3 sets of 5 to 8. `minutes`: 5 lifts of 3 sets come to 45. `weeks: null`.
- Then three `// SAMPLE: new programs in routine-packages.ts`, with real catalog lifts in every day: **Strong in twelve** "Gets your big three up", 12 weeks, 3 days, 60 min: Day A squat, bench, row; Day B deadlift, press, pull-up; Day C squat, bench, curls. **Push, pull, legs** "The classic. For keen people", 6 days, 60 min, no end. **Home, no excuses** "Dumbbells and a floor", 4 days, 40 min.
- `add`: a real one calls `claimPackage`, which answers with the list; find the folder with its `packageId`. A sample one makes **real** routines with calls that exist: `createFolder(name)`, then `saveRoutine` per day into it. So Add works for all of them. One day fails: try it once more, then say which one is missing.
- A program with a price: `Money` on the button and squad E's `poor` sheet when there isn't enough. None has one today.

### `/workout/programs`

`BackBar` "Programs", parent `/workout`. A `Card` `flush` each: picture 120 px high, name in `t-d3`, tagline, "3 days a week" in `rush-text`; owned: "In your routines". Pictures from `mood/`: `barbell`, `gym`, `belt`, `plates`, saved as WebP of 720 px in `public/programs/`, under 60 KB each, `alt=""`; no picture: a `rush` box with Rep `lift-3`. → details. Offline with nothing saved: `ErrorState` "the programs".

### `/workout/programs/[id]`

`BackBar` with the name, parent `/workout/programs`. `Say` `flex` with its own line: "Three lifts, three days, twelve weeks. Bring snacks."; else its `about`. Tiles Weeks, Days a week, Minutes; no weeks: two tiles. A `Card` of days, "Squat, bench, row" → a `Sheet` with that day's lifts, sets and reps, each → `LiftHowTo` when it has an id. (SCREENS.md sends it to Routine details, but there is no routine before you add it.) "Adding it makes your own copy. Change whatever you like."

`foot` **Add to my routines**:
- Not owned: add → `/profile/routines`, that folder open, `toast` "Strong in twelve is yours." If the person had no default folder, make it the default.
- Owned: the button is **Add it again**; `ask` "You already have this one.", "Add a second copy?", `yes` "Add another", `no` "Leave it". A second copy of a **real** program goes the sample way (folder and routines), named "… 2", because the server refuses a second claim.
- Unknown id: "This program is gone." with **All programs**.

## Edge cases

**88–91** "the programs". **92** Add twice makes one copy. **93** Back to the list keeps its place. **95** the picture never pushes text off at 320 px.

## Prove it

On 4120: add each of the four; each gives a folder with all its days and startable workouts. Add one again: asks, then "… 2". Add with the network off: `why` "Needs a connection.", nothing half made. Chooser → Browse programs → Back → Train. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Following a program week by week. New programs on the server.

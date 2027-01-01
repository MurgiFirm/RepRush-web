# F-B1: choosing a lift

Screens: `picker`, `swap`, `createex`, `howto`. Four sheets that the builder, the live workout and the routine editor all open.

**After:** kit A2, A3, A4 and the body map (F-D1). **Beside:** F-B0. **Before F-D5, F-D6 and F-E8,** which open `LiftPicker` too: there is one picker in the app, this one. **Kit used:** A2 `Button ChipRow IconButton ListRow Card TextField SearchField`; A3 `Sheet Loaded EmptyState ErrorState Bone MoreRows useLoad useGo useOnline toast`; A4 `RankPlate Say Rep`; D `BodyMap`.

**Goal.** One set of sheets to find, swap, make or look up a lift. They are finished here and plugged into the old builder right away, so they can be tried before the new screens exist.

## Rules for every squad B screen

- Frontend only. The server is today's. Never call `startSession`, `logSet`, `deleteSet`, `completeSession` or `resetSession` from a component: use `@/lib/offline`.
- Everything visible comes from `@/components/kit`; colours, type and motion from its tokens. No old classes, no `lucide-react`. No icon has only a colour to tell it apart.
- Private things on the phone: `readMine`, `writeMine` from `@/lib/account`. Links: `useGo` or `href`.
- Works at 320 px, at 200% text, in Ink and Chalk, with a keyboard. Weights through `useFormat()`.

## Read first

- `docs/v3/contracts/kit.md`: "Controls", "Rows and cards", "Over the page", "Loading".
- The look: `docs/brand-anime/round-3/build/screens-a.js` 65 `picker`, 66 `swap`; `screens-c.js` 48 `howto`, 49 `createex`. Pictures: `preview/train.png`.
- `frontend/src/components/workout/exercise-picker.tsx`: how the catalog is cached (50–80) and sorted (113–150). Its "By rank" sorts by LP alone, so Bronze 90 LP beats Gold 10 LP: use `rankValue` from `lib/ranks.ts`.
- `frontend/src/lib/muscles.ts`, `frontend/src/lib/api/exercises.ts`, `routines.ts` (`exercises`, `createExercise`), `ranks.ts` (`exercises`).
- `backend/src/workouts/generator.ts` 133–149 and 217–235: what a sore back, knee, shoulder or wrist rules out.

## Build

### `lib/workout/lifts.ts`

```ts
export interface Lift { id: string; name: string; primary: MuscleId[]; secondary: MuscleId[]; equipment: Equipment; level: string; mechanic: 'compound' | 'isolation' | null; category: string; repMin: number; repMax: number; restSec: number; image: string | null; own?: boolean }
export function useLifts(): { list?: Lift[]; byId: Record<string, Lift>; error?: string; reload(): Promise<void> }
export function useMyLifts(): Record<string, { rank: Rank; sets: number }>     // ranksApi.exercises(), useLoad key 'ranks/exercises'
export function findLifts(list: Lift[], words: string): Lift[]
export const EQUIPMENT_LABEL: Record<Equipment, string>
```

- The catalog stays under the phone-wide key `reprush_catalog_v1` and is fetched once per app start. The person's own lifts come from `routinesApi.exercises()` through `useLoad('lifts/own', …)`, with `own: true`. One module-level copy, shared by all callers.
- `findLifts`: every typed word must appear in name, muscle label or equipment, in any order, ignoring case, accents and hyphens. Names that start with the words come first, then names that contain them, then the rest. "db" is dumbbell, "bb" barbell, "ohp" overhead press, "rdl" romanian deadlift.

### `lib/workout/match.ts`, pure, with `__selfcheck()`

`matches(lift, list, { equipment, limits }): { lift; score }[]`, best first, 20 at most, 50 or more only.

- Score 0 to 100: same first muscle 55, else 0 and it is left out. Shared helper muscles 25 × shared / all. Same `mechanic` 12. Rep ranges overlap 8.
- Leave out: the lift itself, equipment the person doesn't have (`user.equipment`, a JSON text; empty means all), categories `stretching` and `cardio` unless the lift is one, and what `limits` rules out, by the same rule as the server.
- Equal scores: lifts with a rank first, then by name.

### `components/workout/lifts/lift-picker.tsx`

```tsx
<LiftPicker open onClose title="Add exercise" onPick={(lift: Lift) => void} />
```

A `Sheet`, full height. It never leaves the page under it, so a live workout stays mounted.

- `SearchField` "Search lifts", `recent="lifts"`. `ChipRow`: **By rank**, **A to Z**, **Performed**, **Muscle**. Starts on By rank when the person has a rank, else A to Z. Muscle shows a second `ChipRow` with the six groups from `GROUP_LABEL` and groups the list by muscle.
- Rows: boxed dumbbell, name, "Quads, 24 sets" (first muscle label, and working sets logged when above 0), then `RankPlate` 44 and a plain `IconButton` `help` "How to do back squat", which opens the how-to on top. Under 360 px the box goes. `MoreRows` after 40.
- Tapping a row calls `onPick` and closes. A lift already in the workout can be picked again (15).
- No hit: `EmptyState` `face-shock`, "Nothing called that.", "Check the spelling, or make it yourself.", button **Create “<words>”**.
- `foot`: `Button` `line` **Create an exercise** → create sheet on top, with the typed words as its name. Back there returns here.
- No catalog yet and offline: `ErrorState`, "the lifts". With a saved one it just works.

### `components/workout/lifts/lift-create.tsx`

```tsx
<LiftCreate open onClose name? onMade={(lift: Lift) => void} />
```

- **Name**, `max` 60. **Main muscle**: `ChipRow` Chest, Back, Shoulders, Arms, Legs, Core; under it a second one with that group's own muscles from `musclesInGroup`, first one chosen. **Equipment**: `ChipRow` `wrap` with the 8 types. `Say` `face-wink`: "Home-made lifts count for XP, but they can’t be ranked."
- "You log it by" from the design is **left out**: the server only stores weight and reps, so Time and Distance would be make-believe.
- Same name as an existing lift, ignoring case, spaces and hyphens: error under the field "You already have that one." with a small button **Use it**, which picks the existing lift.
- **Create it**: `routinesApi.createExercise({ name, primaryMuscle, equipment, mechanic: 'compound' })`, then `useLifts` reloads, `onMade` gets it, and the picker treats it as picked: both sheets close. Failure: the text stays, `toast` "Couldn't create it. You need a connection for this one." when offline, else the server's words.
- `dirty` once a name is typed.

### `components/workout/lifts/lift-swap.tsx`

```tsx
<LiftSwap open onClose lift={Lift} restSec onPick={(l: Lift) => void} onRest={() => void} onRemove={() => void} />
```

- Title "Swap back squat". `Say` `clipboard`: "Rack taken? These hit the same muscles."
- Card of `matches`: boxed `swap`, name, "96% match", plate. `MoreRows` after 8. None: "Nothing close enough with your equipment." and button **Pick another lift** → picker.
- Second card: **Change rest time** with the time → `onRest`. **Remove from workout**, `danger` → `onRemove` and close.
- An own lift, or one that left the catalog (21), only has its muscle or not even that: use what there is, else show the "Nothing close enough" line.

### `components/workout/lifts/lift-howto.tsx`

```tsx
<LiftHowTo open onClose liftId name />
```

- `exercisesApi.catalogExercise(id)` through `useLoad('lift/' + id)`, so it opens offline the second time.
- Top box 230 px, radius 22: the two photos side by side, `alt` "Start" and "End"; while loading a `Bone`. No photo, or it fails to load: `rush` box with `Rep` `lift-3`.
- `ChipRow`: **How to**, **Muscles**, **My history**. How to: numbered steps from `instructions`. None: "Nobody wrote this one down yet." Muscles: `BodyMap` `both`, 150 px, `primary` as `main`, `secondary` as `helper`, with "Quads, glutes" and "Hamstrings and inner thighs help". My history closes the sheet and goes to `/profile/lifts/<id>`; hidden when the lift has no sets. Until squad E builds that page the link gives "Page not found".
- Own lift: no request. The red box, "Your own lift. You know how it goes.", and its muscle.

### Plug in

In `app/(tabs)/workout/page.tsx` only: the old `ExercisePicker` becomes `LiftPicker` for adding and `LiftSwap` for swapping; the row menu gets "How to do it". Nothing else on that page changes. Leave `exercise-picker.tsx`: the old session, the routine editor and squad D's calculator still use it. Whoever removes its last user deletes it.

## Edge cases

**15** picking a lift twice. **21** swap and how-to of an unknown id show its name and no crash. **35** a 60-letter or Bangla own name. **88–91** through `Loaded`. **93** Back closes the top sheet only: how-to over picker over page. **100** focus returns to the row.

## Prove it

`tools/checks/lift-match.mjs`: turns `match.ts` and `lifts.ts`'s `findLifts` into JavaScript with `typescript` from `frontend/node_modules` and runs their checks on `backend/data/exercises.json` (find its real name in `catalog.service.ts`): "db press" finds dumbbell presses; a barbell squat's first match works quads and is not itself; with only `bodyweight` nothing else comes back; `knees` never gives a free-weight compound for legs. Under 2 s.

Then on 4120, `/workout`, 390 px and 320 px, Ink and Chalk:
1. Add: type "squat", tap a result: it is in the list. Add it again: twice.
2. By rank: Gold lifts above Silver, unranked last.
3. Create "Sled push of doom", legs, other equipment: it lands in the list. Create it again: "You already have that one."
4. How to from a picker row, then Back twice: how-to closes, then picker, page still there.
5. Chrome offline after one visit: search, swap and a how-to seen before all open.
6. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

The builder's own look (F-B2), the live workout (F-B3), progress on one lift (E).

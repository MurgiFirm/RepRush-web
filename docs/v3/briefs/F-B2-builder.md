# F-B2: the workout builder

Screens: `builder`, `chooser`, `filters`, `myequip`, `tracker`, and the question for an unfinished workout (case 6).

**After:** F-B0, F-B1, F-D0 and F-E0 (`lib/workout-name.ts`), P1-A6 (`usePrefs`) and the new shell: squad A must have put `AppFrame` in `app/(tabs)/layout.tsx`. **Kit used:** A2 `Button IconButton Chip ChipRow Card Group ListRow SwitchRow SectionHead OptionList`; A3 `Screen TopBar BackBar AppFrame Sheet ask toast Loaded Bone ErrorState useLoad useGo`; A4 `Say Rep useFormat`; D `BodyMap`.

**Goal.** A workout is ready when you open Train, fits your time, level and gym, and can be changed row by row before you start. What you changed is still there when you come back.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first. They apply here.

## Read first

- `frontend/src/app/(tabs)/workout/page.tsx` whole: you replace it. Keep `?routine=<id>` (258–275), which Home uses. `chooser.tsx` whole: replaced too.
- `backend/src/workouts/workouts.controller.ts` 20–58 and `generator.ts` 46–98: what `GET /workouts/generate` takes and gives. `share` is 0 to 1.
- `backend/src/workouts/workouts.service.ts` 229–300: a saved routine as a plan. It **leaves out** own lifts and lifts that left the catalog.
- `frontend/src/lib/api/routines.ts`; `backend/src/profile/profile.service.ts` 830–900 `listRoutines` for the shape and `nextRoutineId`.
- The look: `screens-a.js` 63 and 81 `tracker`; `screens-c.js` 42 `chooser`, 45 `filters`, 46 `myequip`, 70–71 links. `preview/train.png`.
- `docs/v3/contracts/settings.md`: names of the preferences.

## Build

### `lib/workout/draft.ts`

The workout being built, saved at every change as `reprush_builder_v1` with `writeMine`:

```ts
interface BuilderDraft { v: 1; from: { kind: 'made' } | { kind: 'routine'; id: number; name: string } | { kind: 'empty' }; shape: Shape; plan: LivePlan | null; edited: boolean; madeOn: string /* local day */ }
interface Shape { durationMin: 30 | 45 | 60 | 90; difficulty: 'beginner' | 'intermediate' | 'advanced'; split: 'auto' | 'push' | 'pull' | 'legs' | 'full' }
useBuilder(): { draft; loading; error?; build(shape?); openRoutine(id); edit((p: LivePlan) => LivePlan); clear() }
fillBuilder(w: { title: string; lifts: { exerciseId: string | null; name: string; restSec?: number; sets: { weightKg: number | null; reps: number }[] }[] }): Promise<boolean>
```

- `build`: `workoutsApi.generate({ durationMin, difficulty, muscles })`. `split` becomes `muscles`: push = chest, front and side delts, triceps; pull = back group, rear delt, biceps, forearms; legs = legs group; full = quads, hamstrings, glutes, mid_chest, lats, side_delt, abs; auto = left out. Use ids from `lib/muscles.ts`. Equipment is left out: the server takes the person's own.
- `defaultRest` applies to every lift only once the person has changed it from 120; else the server's own rest per lift stays.
- `openRoutine(id)`: `fromRoutine(id)`, then compare with the routine from `routinesApi.routines()` and put every missing lift back in its place, with its name, sets and rest from the routine (`useLifts().byId` for muscle and equipment, else empty). `copyLastNumbers` on: planned weights and reps come from the last workout made from that routine, else as given.
- First visit: a draft from today or one with `edited: true` is shown as it was. Otherwise: the next routine (`nextRoutineId`) when there are routines, else `build()`. An old edited draft shows a quiet line "From Thursday." with **Start fresh**.
- `fillBuilder` is the way in for others: E's "Do it again" (F-E8) calls it and goes to `/workout`. It asks "Start over?" first when the draft is edited, and gives false on "Keep mine".
- Always `ensureUids`. All edits through P1-B3's functions, with no ticked sets.

### `app/(tabs)/workout/page.tsx`

`<Screen title="Train" foot={…}>`. No `TopBar`: the design has its own top row.

**The address**, read once on opening, then cleaned with `replace`. `useSearchParams` sits inside `<Suspense>`.

| `?` | Does |
|---|---|
| `routine=<id>` | opens that routine, as Home uses it |
| `start=1` | starts at once, with the routine if given, else with what is here. Building failed: stays on the builder |
| `lift=<id>` | puts that lift first in the draft, with a `toast` "Back squat is in." Already there: opens as it is |
| `focus=<muscle id>` | builds a workout for that muscle's group |
| `sheet=filters` | opens that sheet |

| Part | What | Goes to |
|---|---|---|
| Title with ▾ | the plan's name: "Leg day" | `chooser` |
| `gear` "Tracker settings" | | `tracker` |
| Three chips | "1 hour", "Medium", "Big gym". From a routine: its length "50 min" and "5 lifts" instead | `filters`; from a routine too |
| Target muscles | three cards at most: `BodyMap` 116 px on the side the muscle is on, name, "46%" | nothing |
| "5 exercises" with **Add** | | `picker`, adds at the end |
| Lift rows | boxed dumbbell, name, "4 sets, 110 kg × 3" (top working set; no weight: "4 sets of 8"), `more` | `swap` |
| **Start workout** | | live workout |

- "Medium" is `intermediate`: the words are Easy, Medium, Hard everywhere. The gym chip is "Big gym", "Small gym", "Home", "Outdoors", "Travel" from `user.trainingLocation`, else "8 kinds of kit".
- Target muscles come from the plan as it is now, not from the server's first answer: working sets per first muscle, whole per cent that add up to 100.
- **Rest** in `swap` opens the small rest sheet for that lift: until F-B5 builds `RestSheet`, use a `Sheet` with a `ChipRow` 1:00, 1:30, 2:00, 3:00. **Remove** shows `toast` "Leg press is out." with Undo.
- Bottom padding so the last row is never under `foot`.

States: building for the first time, `Bone`s for three cards and five rows. Failed with no draft: `ErrorState` "your workout" with Try again, and under it a `line` button **Start an empty workout**, which works offline. Failed with a draft: the draft stays, `toast` says "Couldn't build a new one. Here's the last one." No lifts left: "Nothing in here yet." and **Add an exercise**; Start is disabled, `why` "Add a lift first."

### Sheets, in `components/workout/builder/`

**`chooser.tsx`** "What are we doing?", `art` Rep `clipboard`. `OptionList`-looking cards that act on tap:

- **Pick for me**, sub "Leg day. Your legs are the freshest" from `homeApi.summary().recovery` (`fresh`; none known: "We'll choose") → `build()` with split auto, closes.
- One card per routine of the default folder, "5 exercises, 50 min" (40 s a set plus rest, to the nearest 5). The next one is marked "Up next". → `openRoutine`, closes. More than 6: a `ListRow` **All my routines** → `/profile/routines`.
- **Empty workout**, "Add lifts as you go" → starts at once with the title "Workout".
- `line` button **Browse programs** → `/workout/programs`.
- Offline: routines from the saved answer; without one only Empty workout and the line "Your routines need a connection the first time."
- A draft with `edited: true`: before replacing it, `ask` "Start over?", "Your changes to leg day go away.", `yes` "Start over", `no` "Keep mine".

**`filters.tsx`** "Shape the session", Rep `face-smirk`. "How long?" 30 min, 45 min, 1 hour, 90 min. "How hard?" Easy, Medium, Hard. "Split" Auto, Push, Pull, Legs, Full. Card: **Equipment** "5 of 8 picked" → `/workout/equipment`; **Rest between sets** "2 min" → the rest sheet, which writes `defaultRest`. **Rebuild my workout** → `build(shape)`, closes; asks "Start over?" as above when edited. Choices are kept in the draft even without a rebuild. Coming back from Equipment reopens this sheet: go to `/workout?sheet=filters`, read it once, then clean the address with `replace`.

**`tracker.tsx`** "Tracker settings", also opened from the live workout. Everything through `usePrefs().set`:

| Row | Preference |
|---|---|
| Weight: kg, lb | `units`. Typed drafts keep the unit they were typed in |
| Distance: km, mi | `distance` |
| Start rest timer by itself, "When you tick a set" | `autoRest` |
| Default rest, "2 min" → rest sheet | `defaultRest` |
| Next jumps to next set | `nextAdvancesSet` |
| Show rank to beat | `showRankStrip` |
| Copy last routine's numbers | `copyLastNumbers` |
| Effort scale: Reps in reserve, RPE, Off; "How many more you could have done." (RPE: "How hard it was, 1 to 10.") | `effort` |

`usePrefs` already keeps what the server doesn't know on the phone. Once per account, copy the three old switches from `reprush_tracker_settings_v1` (`readMine`) into the preferences and drop that name.

**`app/(tabs)/workout/equipment/page.tsx`** `BackBar` "Equipment", parent `/workout?sheet=filters`. `ChipRow` Big gym, Small gym, Home, Travel sets a starting choice: all 8; dumbbell, cable, machine, bodyweight, barbell; dumbbell, band, bodyweight; bodyweight, band. Then a card with 8 `SwitchRow`s in this order: Barbell, Dumbbells, Cables, Machines, Bodyweight, Kettlebells, Bands, Plates. No search: 8 things don't need one. `foot` **Save** → `profileApi.update({ equipment, trainingLocation })`, `trainingLocation` as `big_gym small_gym home travelling`; then refresh the cached user, go back to the filters. None on: Save disabled, `why` "Pick at least one. Bodyweight counts." `useUnsavedGuard`. Failure: stays, "Couldn't save that. Try again."

### `components/workout/use-start-workout.ts`

```ts
useStartWorkout(): (w: { title: string; plan: LivePlan; routineId?: number }) => Promise<void>
```

The one way a workout starts, for the builder, chooser, routine details and Home.

1. `findUnfinished()`. One found: `ask({ pose: 'face-shock', title: 'You’re mid-workout.', body: 'Leg day, 5 sets, started Today 18:10.', yes: 'Get back to it', third: 'Bin it and start new', no: 'Not now' })`. Back: `openUnfinished`, go there. Bin: a second `ask` with `danger`, "Bin leg day?", "Its 5 sets go for good.", then `queueBinSession`. Not now: nothing happens. Never two at once (6).
2. `queueStartSession(title, undefined, plan, routineId)`, `void flushOutbox()`, clear the draft, then **at once** `useGo` to `/workout/session/<temp id>` with `replace: false`. The session page swaps to the real id by itself.

The button is locked by its promise, so a double tap starts one.

## Edge cases

**2** edits kept in the draft. **3** offline start of a draft or an empty workout. **6** above. **15** a lift twice. **21** routine with a lost lift. **92** double tap on Start. **95** three muscle cards at 320 px shrink to 96 px. **101** pounds in the rows.

## Prove it

On 4120, `test@reprush.test`, 390 and 320 px, Ink and Chalk:
1. `/workout` opens on a ready workout. Remove a lift, go to Ranks, come back: still removed. Reload: still removed.
2. Every row of the tables above goes where it says. Back closes sheets.
3. Filters → Equipment → only Bodyweight → Save: back on the filters sheet with "1 of 8 picked". Rebuild: only bodyweight lifts.
4. Chooser → a routine with an own lift in it: the own lift is there.
5. Start, Back → Pause, start another: the question. Each of the three answers.
6. Offline: reload, start an empty workout, add a lift. Online again: one workout on the server.
7. `/workout?routine=<id>` opens that routine.
8. `bash tools/check.sh`: ALL CHECKS PASS.

Delete the old `chooser.tsx` and what only it used.

## Not in this piece

The live workout page (the old one still opens until F-B3). Programs and routines pages (F-B8, F-B9): links there give "Page not found" until then.

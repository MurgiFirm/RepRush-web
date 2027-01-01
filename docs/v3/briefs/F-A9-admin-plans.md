# F-A9: admin, the plans

**Needs:** F-A8, F-B1 (`LiftPicker`), F-B8 (`routine-form.tsx`, `/profile/routines`). **Beside:** F-A10. Frontend only, no samples: today's plan endpoints are enough.

**Goal.** An admin writes a plan of a few days and gives it to people. **And the people get it:** today a plan that is given out is read by no page at all, so this piece builds the reader too.

**Screens:** `plans` `/admin/plans`, `editplan` `/admin/plans/[id]` (`new` for a new one), `assign`.

## Read first

- `backend/src/exercises/exercises.service.ts`, the plan part: `exercises` is any JSON. `backend/src/seed/seed.service.ts` 241–272, **`backfillPlans`: on every start it overwrites plans whose `exercises.exercises` list looks like an old seeded one.**
- `F-B8-routines.md`: the form. `F-B9-programs.md`: `add` for a sample program, the same steps you need.
- The look: `screens-c.js` 198, 203–205; `preview/admin.png`.

## Build

### The shape, `lib/plans.ts`, pure, with `__selfcheck()`

```ts
type PlanDay = { name: string; exercises: RoutineExercise[] }        // RoutineExercise: what routinesApi.saveRoutine takes
type Plan = { id: number; name: string; days: PlanDay[] }
readPlan(row, lifts): Plan        writePlan(days): { version: 2; days: PlanDay[]; exercises: [] }
```

- `writePlan` keeps an **empty `exercises` list on purpose**: with a filled one, `backfillPlans` could replace the admin's plan at the next restart, and the old pages read that field too and must not crash.
- `readPlan`: version 2 as it is. An old row is one day: name = `type`, each lift matched to the catalog by exact name (no match: kept by name, `exerciseId` null), `reps: "5-8"` → 5 and 8, `sets`, `rest`; loads are left out: they were one person's.

### `plans`

Shared top of F-A8, tab Plans → `/admin/plans`. `Card` of `ListRow` `folder`, name, sub "3 days, 12 people", "Nobody yet". How many people: no endpoint counts. `useLoad('admin/plan-people', …)` asks `getUserDetail` per joined member, four at a time, after the list is on screen; until then the sub is "3 days". Above 60 members don't ask, sub stays "3 days". `// ponytail:` with that ceiling: "a count in GET /exercises/plans when the server is unparked".

`foot` **Make a plan** → `/admin/plans/new`. Empty: `clipboard`, "No plans yet.", "Write one, give it to everyone."

### `editplan`, parent `/admin/plans`

- `TextField` "Name", 60. `Group` "Days": `ListRow` "Day A", sub "Squat, bench, row" → the day's page; `more`: Move up, Move down, Make a copy, Remove day. `line` **Add a day**; 7 at most, named "Day A" to "Day G".
- A day: `/admin/plans/[id]/[day]`, B's `routine-form.tsx` with the folder row and its own saving left out. If it can't be used like that, ask B for props `hideFolder` and `onSave`; don't copy the form.
- What is being edited lives in `writeMine('reprush_plan_draft_v1/<id>')`, so the day page and Back share it and a killed app offers it back ("You were in the middle of this." **Start fresh**). `useUnsavedGuard` on the plan page only.
- `foot`: with changes **Save plan** → `createPlan` or `updatePlan`, new: replace the address with its id, toast "Saved."; without changes **Give it to people** → `assign`. One button at a time, so nobody gives out an old version.
- Without a day that has a lift: disabled, `why` "Add a lift first."
- Changing a plan people have: under the button "12 people have this. They keep the copy they added."
- `end` `more`: **Delete plan** → `ask` "Delete Strong in twelve?", "People who already added it keep their copy.", `danger` → list.

### `assign`: `components/admin/give-plan.tsx`

`Sheet` "Who gets it?". Opened from a plan: `PersonRow` per joined member with a `Switch`, search above 8 people. Those who have it: on, disabled, `why` "Already theirs. There’s no taking it back yet." (the server has no way to). `foot` "Give it to 2 people" → `assignPlanToAll(id, onlyTheNewOnes)`; toast "Given to Nia and Omar." The server deletes and writes again when it is given twice, so never send people who have it.

Opened from a member or from Invite: the other way round, `OptionList` of plans, "Give it to Nia". Wire both rows of F-A8. After an invite: give it with the `userId` from the answer; if that fails the invite stands, toast "Invite sent, but the plan didn’t go along. Give it from their page."

### The reader: `components/account/given-plans.tsx`

`<GivenPlans />` on `/profile/routines`, first thing on the page. **That page is squad B's: one line, agreed through the Director.** `exercisesApi.getMyPlans()`; for each plan not yet taken: a `Card tone="chalk"`: "Your gym gave you a plan", name, "3 days: squat, bench, row…", **Add to my routines** `small`, `quiet` **Not for me**.

- Add: `createFolder(name)`, then `saveRoutine` per day into it, as F-B9 does; no default folder: make it the default; toast "Strong in twelve is in your routines." A lift without `exerciseId` that no name matches is left out: "One lift isn’t in our list, so we left it out."
- Added or refused is remembered per account and per phone: `writeMine('reprush_given_plans_v1', { [planId]: 'added' | 'no' })`. A folder of the same name counts as added, for a second phone.
- **Show only version 2 plans.** The old seeded ones were given to the first account long ago and would turn up as news.

### Clearing out

Delete `/admin/old`, `components/admin/*-modal.tsx`, and in `lib/api/admin.ts` what nobody calls.

## Edge cases

**15, 21** as in B's form. **35** names. **88–91** "the plans". **92** one save. **93** day → plan → list. **94** draft and guard. **100** order by keyboard through `more`. **101** weights typed in pounds.

## Prove it

`node tools/checks/plans.mjs`: old row → one day; version 2 there and back; a broken row gives a plan with no days and no crash; `writePlan` has an empty `exercises`.

390 px, Ink and Chalk:

1. As `admin@`: make "Summer cut" with two days, one lift with weights in pounds. Reload: the same. **Restart the API: still the same.**
2. Give it to `maya@`: her switch is then fixed. Her page says "Summer cut".
3. As `maya@`, `/profile/routines`: the card; Add; a folder with two days that start a workout. Reload: no card.
4. Delete the plan: Maya's folder is still there.
5. An old seeded plan opens as one day with its lifts.
6. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Taking a plan back, and counting people on the server. Seeing whether someone follows it.

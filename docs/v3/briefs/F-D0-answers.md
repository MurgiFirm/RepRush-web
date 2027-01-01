# F-D0: answers for the Strength screens

**Needs** `frontend/src/lib/sample/index.ts` (squad A, P1-A3). If it is not there yet, wait. **Build before F-D2 to F-D8**; those can then all be built side by side. Frontend only.

**Goal.** Give every Strength screen one typed function to call for its data, so no screen knows what the server can or can't do yet. Real answers where the server has them, sample answers where it doesn't, and one line to change when it does.

## Read first

- `docs/v3/contracts/strength.md` sections 5 to 8: the shapes. Copy the types from there.
- `docs/v3/contracts/kit.md`, "An endpoint that does not exist yet": how samples work. `// SAMPLE:` marks each one.
- `frontend/src/lib/api/{ranks,goals,home,supplements,gamification}.ts`: what exists. `frontend/src/lib/ranks.ts`: rank words.
- `frontend/src/app/(tabs)/ranks/types.ts` 9–72 and `(tabs)/home/page.tsx` 34–73: today's answers, typed. They are right; the server has not changed.
- `backend/src/ranks/ranks.service.ts` 451–498 (leagues), 534–552 (one lift), 568–622 (next target). `backend/src/gamification/gamification.service.ts` 65–192. Read only.

## Rule for old screens

Old screens still call `goalsApi.list/create/remove`, `ranksApi.me/leagues/exercise`, `homeApi.summary`, `supplementsApi.*`, `creatineApi.*`. **Don't change those functions or their types.** Add new ones beside them.

## Build

### `lib/api/errors.ts`

```ts
errorCode(e: unknown): string | null                    // e.response.data.code
errorWords(e: unknown, fallback: string): string        // e.response.data.message when it is a string, or the first of a list; else fallback
sampleError(code: string, message: string): Error       // the same shape, for samples that refuse
```

Import it from `@/lib/api/errors`. `lib/api/index.ts` is the Director's: don't touch it. New files in `lib/api` are imported by their own path.

### `lib/local-day.ts`

```ts
localDay(d = new Date()): string          // 'YYYY-MM-DD' in the phone's own time. Never toISOString().slice(0, 10)
addDays(day: string, n: number): string   diffDays(a: string, b: string): number     // copy both from docs/v3/contracts/code/day.ts
```

### `lib/api/home.ts`

- `export interface HomeSummary`: the `Summary` type from the old Home page, moved here. `goal` typed `unknown`: the new Home doesn't read it.
- `homeApi.starter(user: { createdAt?: string }): Promise<{ data: Starter }>`

```ts
type StarterTask = { id: string; label: string; done: boolean }
type StarterQuest = { tasks: StarterTask[]; done: number; spark: number; xp: number; title: string }
type Starter = { welcome: StarterQuest | null; week: (StarterQuest & { endsAt: string }) | null; lastWorkoutId: number | null }
```

`// SAMPLE: GET /gamification/starter`. Built from real answers where there are any, asked side by side: `gameApi.me()`, `ranksApi.me()`, `socialApi.friends()` (a failed friends call counts as none), and `workoutsApi.getSessions()` for `lastWorkoutId`, the newest with a `completedAt`.

| Quest | Tasks, in order | Done when |
|---|---|---|
| `welcome`, 150 Spark, 100 XP, "Fresh Meat" | `join` Join RepRush | always |
| | `reminders` Turn on reminders | `Notification.permission === 'granted'`, where `Notification` exists |
| | `lifter` Pick your lifter | `avatar.avatarId` or `avatar.profileImage` is set |
| | `workout` Finish a workout | `lifetime.workouts >= 1` |
| `week`, 300 Spark, 250 XP, "Still Here" | `friend` Add a friend | the `friends` list in the answer has at least one (`incoming` doesn't count) |
| | `second` Finish a second workout | `lifetime.workouts >= 2` |
| | `ranks` Earn 10 ranks | `bodyrank.placements.done >= 10` |
| | `share` Share a workout | sample: false |
| | `streak` Reach a 3-day streak | `streak.best >= 3` |

`endsAt` is `createdAt` plus 7 days. `week` is null once that has passed, or without `createdAt`. A quest is null once collected.

- `homeApi.collectStarter(which: 'welcome' | 'week'): Promise<{ data: { spark: number; xp: number; title: string } }>`. `// SAMPLE: POST /gamification/starter/:which/collect`. Remembers it in memory only.

### `lib/api/ranks.ts`

Types `Rank`-based, exported: `ExerciseRank`, `MuscleRank`, `RankOverview`, `NextTarget`, `LiftDetail`, `League`, `LeagueRow`, `Need`, `Drop`, as in the contract. `NextTarget.need` is optional for now.

```ts
type Me = { sex?: string | null; weightKg?: number | null } | null          // pass `user` from useAuth()
ranksApi.overview(me: Me): Promise<{ data: RankOverview }>        // GET /ranks/me
ranksApi.lift(id: string, me: Me): Promise<{ data: LiftDetail }>  // GET /ranks/exercise/:id
ranksApi.league(): Promise<{ data: League }>                      // GET /ranks/leagues
```

Each calls the real endpoint and fills in what is missing, in one pure function per answer in `lib/api/ranks-fill.ts`:

- `needs`: `'sex'` when it is empty, `'bodyweight'` when it is empty or 0.
- `waitingLifts`: 0. `drop`: null. `// SAMPLE:` both.
- `next.bodyweight`: `weightKg === null`. `next.progress` becomes 0 to 100 (the server sends 0 to 1). `next.loads.kg`: `{ weight: weightKg ?? 0, reps }`. `next.loads.lb`: the same reps, weight up to the next 5 lb. `// SAMPLE: loads from the server`.
- `nextState`: `'needs'` when `needs` isn't empty; `'unranked'` when `rank` is null; `'top'` when `next` is null; else `'climbing'`.
- `league`: `// SAMPLE:` `{ index: 1, name: 'Iron', up: 'Steel', down: 'Copper' }`. `endsAt` from `season.endsAt`. `rows` gain `position`, from 1.

```ts
ranksApi.check(b: { exerciseId: string; weightKg: number; reps: number; bodyweightKg: number; sex?: string; age?: number }):
  Promise<{ data: { rank: Rank; e1rm: number; next: { rank: Rank; loads: NextTarget['loads']; bodyweight: boolean } | null } }>
```

`check` is the real `POST /ranks/calculate`. The server doesn't send `next` yet: `// SAMPLE: next in POST /ranks/calculate`, the next division from the ladder, at 4% more weight rounded up to 2.5 kg or 5 lb and the same reps, or two more reps when the weight is 0. Null at Olympian.

### `lib/ranks.ts`, new helpers, no change to what is there

```ts
nextRank(r: Rank): Rank | null                          // the next division; null at Olympian. LP 0
maxOf(weightKg: number, reps: number): number           // a single is its own weight; otherwise weight * (1 + min(reps, 12) / 30)
shownRank(r: Rank | null | undefined): Rank | null      // null for unranked: RankPlate draws the "?"
strongerThan(r: Rank): number                           // percentile, whole, 1 to 99
targetWords(n: NextTarget, unit: 'kg' | 'lb'): string   // "115 kg × 3", "9 reps" when bodyweight and weight 0. Prints loads[unit], never converts
dropWords(d: Drop, weight: (kg: number) => string): string
   // bodyweight: "You're 3 kg heavier, so the same lifts count for a little less." or "lighter … for a little more"
   // break: "41 days without training it. One good set brings it back."
rankTone(r: Rank | null): Tier | 'mute'                 // the kit's Tone for bars and rays
```

### `lib/api/goals.ts` and `lib/sample/goals.ts`

Types `Goal` and `NewGoal` from the contract.

```ts
goalsApi.active(): Promise<{ data: Goal[] }>        // SAMPLE: GET /goals?status=active, soonest date first, no date last
goalsApi.past(): Promise<{ data: Goal[] }>          // SAMPLE: GET /goals?status=past, newest first
goalsApi.add(g: NewGoal, now: { current: number; name: string }): Promise<{ data: Goal }>     // SAMPLE: POST /goals
goalsApi.end(id: number): Promise<{ data: { message: string } }>                              // SAMPLE: DELETE /goals/:id
```

All four work on one list in memory. Dates are worked out from today, so the sample never goes stale. It starts with:

- Active: lift "Bench press 100 kg" (current 96, start 82, 78%, 19 days left, on track, a series of 12 points over 60 days); consistency "Train 5 days a week" (4 of 5 this week, week 6 of 8).
- Past: "Bench press 80 kg", achieved; "Train 3 days a week", achieved; "Back squat 120 kg", missed, ended at 112.

`add` runs `buildGoal(input, now, today)`, pure, in the same file: fills every field, and refuses with `sampleError` and the codes and words of the contract's table. `now.current` is the estimated max in kg for a lift (reps for a weight of 0), or the bodyweight. "Already there": a lift whose estimated max already meets `maxOf(weightKg, reps)`; `up` when at or above the target; `down` when at or below. Bodyweight `percent` is `(current - start) / (target - start)`, so it fills the right way in both directions. `title` for one rep leaves out "× 1".

`end` moves an active goal to past as `removed`; a past one goes for good.

### `lib/api/moments.ts` and `lib/sample/moments.ts`

`momentsApi.take(kinds?: string[]): Promise<{ data: { moment: Moment | null } }>`. `// SAMPLE: POST /moments/take`. `Moment` is a union on `kind` with the six `data` shapes of the contract's table. Answers null, except: `localStorage['reprush.moment']` holding a kind (or several with commas) gives the sample for the first allowed one and takes it off the list. That is how a tester sees each one once. The samples say what the design says: 12 days lost, Thursday's freeze, bench 100 kg five days early, 4th of 30 in Iron with 340 LP moving up to Steel, the deadlift 26 days ago. `league_result:down` gives the downward one.

### `lib/api/supplements.ts` and `lib/sample/supplements.ts`

```ts
type Schedule = { when: 'daily' | 'training'; remindAt: string | null }      // "21:00"
type Plan = { id: number; name: string; unit: string; amount: number; takenToday: number; logIds: number[]; schedule: Schedule }
supplementsApi.plans(): Promise<{ data: Plan[] }>                             // GET /supplements/today, plus schedules
supplementsApi.addPlan(p: { name: string; unit: string; amount: number; schedule: Schedule }): Promise<{ data: Plan }>
supplementsApi.setSchedule(id: number, s: Schedule): Promise<{ data: Schedule }>
creatineApi.reminder(): Promise<{ data: { remindAt: string | null } }>
creatineApi.setReminder(remindAt: string | null): Promise<{ data: { remindAt: string | null } }>
```

`amount` is `defaultDose ?? 1`; `takenToday` and `logIds` come from `totalToday` and `logs`. `addPlan` calls the real `add` with `defaultDose`. Schedules and reminder times are `// SAMPLE: supplements.schedule` and `// SAMPLE: creatine reminder time`: in memory, `daily` and no reminder until changed.

### Checks

`ranks-fill.ts`, `sample/goals.ts` and the new helpers in `ranks.ts` each carry `__selfcheck()`. Cover: no sex; weight 0; bodyweight lift; top of the ladder; lb rounding up; a goal up, down, hold; already there; a date of today; the 11th goal.
`tools/checks/strength-answers.mjs` compiles these three files with the repo's `typescript` into a temp folder, runs the self-checks and prints `strength answers ok`. `tools/checks/offline-split.mjs` shows how a check loads frontend files.

## Every Strength screen (F-D2 to F-D8 point here)

1. **Read:** your brief, `docs/v3/DESIGN.md`, `docs/v3/contracts/kit.md`, and the pictures your brief names. The kit is the only source of parts: `import { … } from '@/components/kit'`. Something missing: report it, don't build a copy.
2. **Files.** Pages go in `frontend/src/app/(tabs)/…/page.tsx`. A page file exports only the page. Parts used by two pages go in `frontend/src/components/strength/`. No hex colours, pixel text sizes, raw durations or old class names.
3. **Data** through `useLoad(key, get)` and `Loaded`, never by hand. Same key for the same answer: `home/summary`, `game/me`, `ranks/me`, `ranks/league`, `goals/active`, `goals/past`. After a write, `reload()` what it changed.
4. **Four states, every time.** Loading: `Bone`s in the finished layout. Empty: as the brief says. Error: `Loaded` does it. Offline: saved data stays and `Screen` shows its line; a button that needs a signal is `disabled` with `why="Needs a connection."` when `!useOnline().online`.
5. **Going places:** `href` or `useGo()`. The back arrow is `BackBar parent="…"`. "Sheet" has no address of its own: it is state in the page.
6. **Numbers** only through `useFormat()`, dates through `day()` and `left()`. Stored values are kg and cm.
7. **A page that reads `?something`** uses `useSearchParams` inside `<Suspense>`, or the build fails.
8. **Words** exactly as in the brief. One main button and one speech bubble per screen.
9. **Check yourself** in Ink and Chalk at 320, 390 and 430 px, text at 200%, keyboard only, `lb`, and with `localStorage['reprush.sample']` set to `fail` and `empty`. Compare with the design picture side by side.

## Edge cases

**45** `needs`. **50** `nextState: 'top'`, `shownRank`. **51** zones come from the server, already at most a third. **58, 59** `buildGoal`. **101** `targetWords` prints `loads[unit]`.

## Prove it

```bash
bash tools/check.sh quick
node tools/checks/strength-answers.mjs         # strength answers ok
grep -rn "SAMPLE:" frontend/src/lib/api         # the list of server work left, each with its method and path
```

With `node tools/stack.mjs up d`, log in at `http://localhost:4140/login` as `test@reprush.test`: the old Home, Ranks and Health pages work exactly as before. Then `down d` and `bash tools/check.sh`.

## Not in this piece

Any screen. Any change in `backend/`. `clearsTarget` for the live workout: it needs `need` from the server.

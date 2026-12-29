# Contract: days, bodyweight, body map, ranks, goals, moments

**Frontend first (28 December).** The shapes below are what screens use today. What the server cannot answer yet comes from `lib/sample` through `lib/api`; `briefs/F-D0-answers.md` lists which. The server pieces D1, D2 and D4 to D7 are parked; D3, the body map, is `briefs/F-D1-body-map.md`.

Squad D. `D1` to `D7` name the Phase 1 piece that delivers a line. Error bodies are `{ statusCode, code, message }`, as in `account.md`; `message` is ready to show.

**Code, ready to copy** (each file compiles against the repo and passes its own `__selfcheck()`): `contracts/code/day.ts`, `streak.ts`, `target.ts`, `goal-math.ts`, `league-math.ts`, `body-map.tsx`, `build-body-map.py`.

## 1. Days and time zones (D1)

`backend/src/common/day.ts`. **An instant is a `Date`; a day is a `'YYYY-MM-DD'` string.** Never add 24 hours to get tomorrow, never call `getDate()`, `setHours()` or `toISOString().slice(0, 10)` to get a day.

```ts
DEFAULT_TIME_ZONE = 'Asia/Dhaka'                                   // every account and workout from before v3
zoneOf(user: { timeZone?: string | null }): string                 // the zone "today" is read in
sessionDay(s: { startedAt; timeZone? }): string                    // THE day of a workout: where and when it began
dayKey(at: Date, zone: string): string      hourOf(at: Date, zone: string): number       // 0 to 23
startOfDay(day: string, zone: string): Date                        // first instant; right on 23 h, 25 h and midnight-less days
noonOf(day: string, zone: string): Date                            // for a date somebody picked
addDays(day, n): string      diffDays(a, b): number                // b minus a
weekStart(day, firstDay: 0 | 1 = 1): string      weekday(day): number     isoWeek(day): string    // '2026-W32'
isDayKey(v): v is string     isTimeZone(v): v is string
```

- "Today" is `dayKey(new Date(), zoneOf(user))`. It ends at `startOfDay(addDays(today, 1), zone)`.
- A workout is on `sessionDay(session)`, always from `startedAt`, never `completedAt`. Quests, streaks, heatmap, history, feed and consistency goals all use it.
- Quest weeks start on Monday in the person's zone. `preferences.weekStart` only changes how a calendar is drawn. League weeks start on Monday 00:00 **UTC** for everyone.
- Travel: a workout keeps the zone it began in, so old days never move. Only "today" follows the person.

```ts
PATCH /users/me/time-zone { timeZone: string } → { timeZone: string }        // 400 zone_unknown "That time zone isn't one we know."
```

The phone sends it by itself after `/auth/me` when it differs (`frontend/src/lib/time-zone.ts`). Nobody else calls it. `user.timeZone` is on every user object.

**B, for case 56:** `startSession` gains a last argument `began?: { startedAt?: Date; timeZone?: string }`. D1 adds it and fills in now and `zoneOf(user)`. B passes the phone's values through the outbox, along with `completedAt` and each set's `loggedAt`. Limits, checked on the server: a zone must pass `isTimeZone`; a time more than 5 minutes ahead becomes now; anything after that is kept, however old. Streak, freeze, quests, ranks, goals and leagues need nothing more: they are worked out from those columns.

## 2. Streak (D1)

`backend/src/gamification/streak.ts`. One rule; Home, Profile, boards, quests and pushes call it.

```ts
streakWithFreezes(trainedDays: string[], today: string): {
  current: number; best: number; freezes: number;
  covered: string[]                                   // days a freeze paid for; draw these as 'frozen'
  lost: { days: number; lastDay: string } | null      // set only while there is no live streak
}
countsAsTraining(session): boolean                    // finished, and not a Rank Calculator entry
```

A freeze covers one missed day and is spent as soon as that day is over. Two missed days in a row end the streak, even with two freezes.

## 3. Bodyweight, one path (D2)

`BodyWeightService` is the only thing that writes `body_weight_logs` or `users.weightKg`. `users.weightKg` always equals the entry with the newest date.

```ts
log(userId, weightKg, note?, date?): Promise<Weighed>      // same signature as today. One entry per day: the same day replaces it
remove(userId, id): Promise<{ current: number | null }>
weightOn(userId, day): Promise<number | null>              // newest entry on or before that day
syncCurrent(userId): Promise<number | null>                // after an import wrote entries itself (A)

POST   /body-weight { weightKg, note?, date? } → Weighed
DELETE /body-weight/:id                        → { message: 'Entry deleted', currentWeightKg: number | null }
type Weighed = { id: number; date: string; weightKg: number; note: string | null; currentWeightKg: number; isCurrent: boolean }
```

- `isCurrent: false` means a newer entry exists. Say "Saved for 12 December. Your current weight stays 82.4 kg."
- 400 `weight_range` "Enter a weight between 25 and 400 kg." 400 `date_invalid` "Pick a real date." 400 `date_ahead` "That day hasn't happened yet."
- **C:** keep calling `log(userId, kg)`; it sets `users.weightKg`. **B:** Finish calls `queueBodyWeight(kg)` from `@/lib/offline`, which now stamps the phone's day.
- Never write `weightKg` through `users.update`. Deleting the last entry makes the weight unknown.

## 4. Body map (D3)

```tsx
import { BodyMap } from '@/components/kit/body-map'
interface BodyMapProps {
  side: 'front' | 'back' | 'both'
  height: number                                     // px, 116 or more. Width follows: 0.51 of it for a man, 0.44 for a woman
  fills: Partial<Record<MuscleId, BodyTone>>         // a muscle left out is grey
  label: string                                      // what it shows, in words: "Muscles worked: quads, glutes"
  figure?: 'man' | 'woman'                           // default: this person's own setting, bodyFigure(prefs, user)
  onPick?: (m: MuscleId) => void                     // makes muscles tappable, and gives keyboards and screen readers one button each
  describe?: (m: MuscleId) => string                  // with onPick: read after the name, "Quads, Gold II"
  picked?: MuscleId | null                           // outlined
}
// BodyFit, same props: `height` is the most it may take; it shrinks to the space it is given
type BodyTone = Tier | 'main' | 'helper' | 'light' | 'fire' | 'warm'
```

Tiers for ranks; `main` `helper` `light` for what a workout hits; `fire` (tired) and `warm` (nearly) for recovery. `unranked` is the same grey as left out. `figure` for someone else's body must be passed: `bodyFigure({ bodyMap: 'auto' }, them)`. It works offline and costs two small pictures per figure pair, so it can go in a feed.

**Muscle ids.** One list of 21, the same strings everywhere: `MUSCLES` in `lib/muscles.ts`, `backend/data/muscles.json`, `muscleId` in `GET /ranks/bodygraph`, the keys of recovery `fatigue`, and `primary`/`secondary` in the catalog. No translation is needed.

`neck traps front_delt side_delt rear_delt upper_chest mid_chest lower_chest biceps triceps forearms lats upper_back lower_back abs obliques glutes quads hamstrings adductors calves`

## 5. Ranks (D4)

```ts
type Need = 'sex' | 'bodyweight'
GET /ranks/me            → today's fields, plus { needs: Need[]; waitingLifts: number; bodyrank: { …; drop: Drop | null } }
GET /ranks/exercise/:id  → { …; needs: Need[]; nextState: 'needs' | 'unranked' | 'climbing' | 'top'; next: NextTarget | null }
POST /ranks/calculate    → { …; needs: Need[] }      // unranked when something is missing, never a guess, never a 500
ExerciseRank, MuscleRank gain  drop: Drop | null

type NextTarget = {
  rank: Rank; percentile: number; progress: number; bodyweight: boolean
  loads: { kg: { weight: number; reps: number }; lb: { weight: number; reps: number } }   // loadable in that unit; weight 0 = body alone
  need: { e1rmKg: number; offsetKg: number; factor: number }
  weightKg: number | null; reps: number                                                   // loads.kg again, for screens from before v3
}
type Drop = { reason: 'bodyweight'; from: Rank; fromKg: number; toKg: number } | { reason: 'break'; from: Rank; days: number }
```

`users.sex` is `'male' | 'female' | 'average'` or null. `average` sits exactly halfway between the two standards. While `needs` is not empty everything is `unranked`, on a real, drawable shape: ask for just those things (case 45).

```ts
// frontend/src/lib/ranks.ts
REP_CAP = 12
clearsTarget(next: NextTarget, weightKg: number, reps: number): boolean     // instant, works offline
dropWords(drop: Drop, format: (kg: number) => string): string               // the sentence to show, in the person's unit
```

**B, case 16:** after a set, if `clearsTarget` is true, show it at once; when the set has synced, fetch `/ranks/exercise/:id` again. Print `loads[unit]` as it is, never convert `kg` to pounds. For reps above 12 show "Ranks count up to 12 reps. Go heavier to climb."

## 6. Goals (D5)

```ts
GET    /goals                    → Goal[]        // active, achieved, missed. What today's screens read
GET    /goals?status=active      → Goal[]        // soonest date first
GET    /goals?status=past        → Goal[]        // achieved, missed, removed. Newest first
POST   /goals NewGoal            → Goal
DELETE /goals/:id                → { message }   // active: moves to past as removed. Past: deleted for good

type NewGoal =
  | { type: 'lift'; exerciseId: string; weightKg: number; reps: number; targetDate: string }
  | { type: 'bodyweight'; direction: 'up' | 'down' | 'hold'; weightKg: number; targetDate: string }
  | { type: 'consistency'; perWeek: number; weeks: number }                              // 1 to 7, 1 to 52
type Goal = {
  id: number; type: 'lift' | 'bodyweight' | 'consistency'; title: string                 // "Bench press 100 kg × 5"
  status: 'active' | 'achieved' | 'missed' | 'removed'
  unit: 'kg' | 'reps' | 'days'; startValue: number; current: number; targetValue: number; percent: number
  weightKg: number | null; reps: number | null; direction: 'up' | 'down' | 'hold' | null
  perWeek: number | null; weeks: number | null; thisWeek: { done: number; of: number; number: number } | null
  exerciseId: string | null; exerciseName: string | null
  createdDay: string; targetDate: string | null; daysLeft: number | null; achievedDay: string | null; endedDay: string | null
  forecast: { onTrack: boolean | null; expectedDay: string | null; valueAtTarget: number | null } | null
  series: { day: string; value: number }[]                                               // 60 at most
  achieved: boolean; achievedAt: string | null; createdAt: string                        // for screens from before v3
}
```

| `code` (400) | `message` |
|---|---|
| `already_there` | You've already done that. Aim higher. (bodyweight: You're already there. Pick "Hold" to stay there.) |
| `goal_date` | Pick a day from tomorrow to three years from now. |
| `goal_invalid` | Something in that goal doesn't add up. Check the numbers. |
| `goal_limit` | Ten goals at once is plenty. Finish or remove one first. |

`title` is in kg; a screen showing pounds builds its own from `weightKg` and `reps`.

## 7. Once-only moments (D6)

For anything a person must see once, on whichever phone they open first, and never two on top of each other. The server keeps only *that it was shown*. Whether it happened is worked out.

```ts
// backend/src/moments/moments.service.ts. MomentsModule is global: inject MomentsService, import nothing
register(source: {
  kind: string; priority: number                                     // lower goes first
  collect(userId: number, ctx: { now: Date; today: string; zone: string; lastShown: Date | null }): Promise<{ key: string; data: object } | null>
}): void                                                             // call it in onModuleInit. `key` names the one event: 'streak_lost:2026-08-14'

POST /moments/take { kinds?: string[] } → { moment: { kind: string; key: string; data } | null }   // marks it shown
```

| Priority | `kind` | `data` | Owner |
|---|---|---|---|
| 10 | `goal_reached` | `{ goal: Goal }` | D6 |
| 20 | `league_result` | `{ week; league; position; size; lp; movement: 'up'\|'down'\|'stay'; now: string }` | D7 |
| 30 | `streak_lost` | `{ days: number; best: number; lastDay: string }` | D6 |
| 40 | `freeze_used` | `{ day: string; left: number; streak: number }` | D6 |
| 50 | `goal_missed` | `{ goal: Goal }` | D6 |
| 60 | `rank_slipping` | `{ muscleId; label; rank: Rank; days: number; exerciseId; exerciseName; others: number }` | D6 |

- **One per visit.** Home asks once when it opens with nothing over it and no workout running (`useMoment()` in `frontend/src/lib/moments.ts`). The next one waits for the next visit. Finish may take `{ kinds: ['goal_reached'] }` at the end of its own Win screens (B).
- **Another squad's moment:** register a source with a free priority and add a row here. Things about one phone (install, notifications, What's new) stay on the phone.
- E's notifications `streak` and `slipping` are nudges beforehand; these are the news afterwards. E's words don't change.

## 8. Leagues (D7)

```ts
GET /ranks/leagues → {
  league: { index: number; name: 'Copper' | 'Iron' | 'Steel' | 'Chrome' | 'Tungsten'; up: string | null; down: string | null }
  endsAt: string                                 // count down to this; at zero, load again
  promoteTop: number; demoteBottom: number       // 0 to 5, a third of the group at most; 0 where there is nowhere to go
  rows: LeagueRow[]                              // today's shape, plus position; userId is null for a masked row (social.md)
  season; division                               // as today, until the old screen is gone
}
```

Ties: more LP, then whoever got there first, then the older account. Everyone starts in Copper.

## What D needs

- **B, in the builder (F-B2):** `/workout?routine=<id>&start=1` and `/workout?start=1` start at once (Home); `?focus=<MuscleId>` builds around one muscle (Ranks, Body); `?lift=<exerciseId>` adds that lift to today's plan (Ranks, moments). Until then they just open the builder.
- **B, share cards:** `/share/workout/<id>`, `/share/rank/<exerciseId or 'bodyrank'>`, `/share/streak/current`.
- **B may use** `LogWeight`, `AddSupplement` and `MomentView` from `components/strength/` on Finish and the Win screens.
- **A:** the new shell in `(tabs)/layout.tsx` before F-D2. `usePrefs()` and `bodyFigure()`; `BodyMap` works before them, on `user.sex`. The About page links `/body/LICENSE.txt`.
- **Parked, server:** B's times and zone after D1, E1's `PeopleService` before D7, C2's `ageOn` before D4.

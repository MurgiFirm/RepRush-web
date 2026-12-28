# F-E9: statistics and lifts

**Needs:** F-E5, F-E0, A1 to A4. **Beside:** F-E3, F-E4, F-E6 to F-E8, F-E10.

**Goal.** Show whether it's working: how much you do, and how each lift moves. All real data, worked out on the phone from two answers.

**Screens:** `stats` `lifts` `liftprogress`.

## Read first

`contracts/social-screens.md`: `historyApi`. `lib/history-stats.ts` (F-E0). Design: `screens-b.js` 80; `screens-c.js` 137, 138; `preview/profile.png`. Old code: `profile/statistics.tsx`, `app/progress/page.tsx`, `components/progress/exercise-progress.tsx`.

## Files

`app/(tabs)/profile/stats/page.tsx`, `lifts/page.tsx`, `lifts/[id]/page.tsx`. `app/progress/page.tsx` becomes a redirect to `/profile/lifts`, and `app/leaderboard/page.tsx` one to `/friends?tab=boards`: the second shows everybody's bodyweight and lifts to everyone today.

## `stats`, `/profile/stats`, parent `/profile`

- `ChipRow`: 7 days, 30 days, 6 months, Year. Start on 30 days. `?w=182`, `replace`. With `analysisWindow: 'calendar'` they read This week, This month, This half, This year.
- "Volume" card: the total in `t-d1`, `Bars` 110 from `statsFor().bars`, the last one in `rush`. Compared with the window before: "Up 12%" in `done-text`, "Down 8%" in `mute`, nothing when that one was empty.
- Four tiles: Workouts, Average time, Sets, Favourite (the lift's short name, two lines at most) → `/profile/lifts/<key>`.
- "Workouts a week": `Line`. Fewer than 2 weeks: leave it out.
- "What you train", new: the three muscles with most sets is not in this data, so don't add it.
- No workout in the window but some before: zeros and "Nothing in these 7 days. Try a longer window." None ever: `emptylog` (F-E8), `BackBar` "Statistics".

## `lifts`, `/profile/lifts`, parent `/profile`

- `SearchField` "Search 214 lifts" with the real number of the list below. `ChipRow`: Done, All, Made by me. `?show=all`.
- **Done**: `lifts()`, most often first. `RankPlate` 46, name, "24 times, best 110 kg" ("1 time"; bodyweight lifts "best 12 reps" when the weight is 0). No rank: the "?" plate.
- **All**: the catalog (`exercisesApi.catalog()`, 873), by name, with what I've done on top. Not done yet: sub is the muscle, "Quads". Draw 40 at a time with `MoreRows`; the list is one answer, keep it in `useLoad`.
- **Made by me**: `profileApi.exercises()`, id `custom:<n>`. Empty: `clipboard`, "Nothing home-made yet.", "Can't find a lift? Make your own while you plan a workout.", "Plan a workout" → `/workout`.
- Row → `/profile/lifts/<key>`, `encodeURIComponent`. Search ignores case, order of words and hyphens: "bench dumbbell" finds "Dumbbell Bench Press". Nothing: "No lift called “xyz”."

## `liftprogress`, `/profile/lifts/[id]`, parent `/profile/lifts`

- `BackBar` with the lift's name, one line, "…". `ChipRow`: 1 month, 6 months, Year, All; start on 6 months, or All when that holds fewer than 2.
- Card: "Estimated max" with a help `IconButton` whose `Sheet` says "The most you could probably lift once, worked out from your best set. Sets above 12 reps count as 12."; the newest value in the window in `t-d1`; "Up 9 kg" against the first in the window. `Line` of `e1rm`, a dot and its text at records.
- Bodyweight lift at 0 kg: the card is "Most reps" and the line follows reps.
- Tiles: Best (weight), Times, Reps. "See its rank" `line` → `/ranks/lift/<id>` when it has an id.
- "Every time you did it": `ListRow` date, sub "110 × 3, 110 × 3, 110 × 2" (`set` with `bare`, warm-ups left out), → `/profile/history/<sessionId>`. 20, then `MoreRows`.
- One time only: the number without a line, "Do it once more and there's a line here."
- Never done: `idle`, "Not lifted yet.", "Do it once and your progress starts here.", "Plan a workout" → `/workout`.
- **Lifts with no id** (your own, and old ones the catalog doesn't know): the server keeps their history by name and without the workout's number, so those rows aren't tappable, and the plate is "?" with "Only catalog lifts get ranks."

## Edge cases

**10** 0 kg reads in reps. **21** unknown lifts by name. **35** a 90-letter lift name. **48** the 12-rep line. **55** the day is the start day. **88–91** "your stats", "your lifts", "this lift". **95** four tiles at 320 px. **98, 99** charts. **100** charts have hidden lists. **101** pounds and commas; the search takes no numbers. **102** 1,284,500 kg.

## Prove it

1. Add up 30 days by hand from `GET /workouts/sessions/history` in a small script: the same volume, workouts, sets, average.
2. Each chip in rolling and calendar, Monday and Sunday start.
3. Bench press: the list matches `GET /workouts/progress/…`, a row opens that workout, Back returns to the same place.
4. A lift made by you with one workout; a lift never done; `/profile/lifts/nonsense`: never a blank page.
5. Pounds: no "kg" on the three pages. All 873: scrolling stays smooth on a 4 times slowed CPU.
6. `/progress` and `/leaderboard` redirect. Robot: `--only stats,lifts,liftprogress`. `bash tools/check.sh`.

## Not in this piece

Ranked lifts and one lift's rank (D). Making a lift (B).

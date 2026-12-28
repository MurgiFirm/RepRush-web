# F-B7: the Win screens and the share picture

Screens: `summary`, `recap`, `rankup`, `streakwin`, `progression`, `medalwin`, `levelup`, `sharecard`.

**After:** F-B6, F-E0 (`lib/workout-name.ts`, `lib/medal-words.ts`), F-D0 (`lib/ranks.ts` helpers). **Kit used:** A1 `enter pop land rise feel`; A2 `Button ChipRow Card`; A3 `Moment Rays Screen BackBar Bone toast useGo useOnline useLoad`; A4 `RankPlate LiftRow StatTile TileRow Week Flame Money Medal Progress Rep Say useFormat num`.

**Goal.** The reason people finish: what you just earned, one screen at a time, every number true. Without a signal you still get the first one, and the rest later.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `frontend/src/app/workout/summary/[id]/page.tsx`: replaced and deleted. Look at how it waits for the sync.
- `backend/src/workouts/workouts.service.ts` 483–535: the summary. `backend/src/gamification/gamification.service.ts` 65–192 and `rules.ts` 95–141, 205–225: what pays what. Read only.
- `frontend/src/lib/ranks.ts`: `rankValue`, `isPromotion`, `rankLabel`.
- The look: `screens-a.js` 84–96; `screens-c.js` 64 `sharecard`, 79. `preview/train.png`.

## Build

### `lib/workout/win.ts`: what changed

```ts
interface Snapshot { ranks: Record<string, { name: string; rank: Rank }>; xp: number; level: number; into: number; need: number; spark: number; streak: number; best: number; life: { workouts: number; minutes: number; records: number }; medals: Record<string, number> }
takeBefore(sessionId): void                       // called by useStartWorkout, never waited for
useWin(sessionId): { steps: Step[]; now: Phone; win?: Win; waiting: boolean; offline: boolean }
winOf(before: Snapshot | null, after: Snapshot, summary, tracked): Win      // pure, __selfcheck()
pendingWin(): { sessionId: number; title: string } | null                   // for Home (squad D)
```

- `takeBefore`: `ranksApi.exercises()` and `gameApi.me()` side by side, stored as `reprush_win_v1/<sessionId>` with `writeMine`. No signal at the start: use the saved answers of `useLoad` (`ranks/exercises`, `game/me`) when they are from the last 24 h, else null. It must move with the id: read it under the temp id too.
- `Phone` is what this phone knows by itself: title, minutes, working sets, volume, and records (lifts whose best set beat `best` from `reprush_lift_info_v1`). Always there.
- After: only when no write for this workout waits any more. Then `ranksApi.exercises()`, `gameApi.me()` and `getSessionSummary(id)`, once, and store `win`. A reload shows the same numbers, never a second payout. Keep the 5 newest.
- **Numbers.** LP gain: `rankValue(after) - rankValue(before)`, only lifts of this workout, only above 0. New rank: `isPromotion` on tier and division, not on LP alone; a first rank counts. XP lines from the difference in `life` and `best`: Workout 200 each, Time bonus 1 a minute, Record bonus 10 each, Streak bonus 4 for each day your best streak grew. Leave out lines of 0. **The total is `after.xp - before.xp`; anything the lines don't explain is one line "Quests".** They always add up. Spark is `sessionSpark`, 0 when `tracked` is off.
- `tracked` off: only Win 1, with "This one doesn’t count towards your stats."
- `before` is null: no gains, no "new" ranks, medals or levels are claimed. Win 1, then Win 2 as "Where you stand", then the end.

### `app/(tabs)/workout/summary/[id]/page.tsx?step=1..7`

Each step is a `Moment` or `Screen`. A step without anything to show is **skipped**, also when its number is typed in the address. Going on uses `replace`, so the phone's Back from any step goes Home, never back into a finished workout. No tab bar, no dock.

| Step | Shows | When | Button |
|---|---|---|---|
| 1 `summary` | `rush` rays, Rep `lift-6`. "Leg day: handled." Tiles: Minutes, Records, XP "+268". No XP known: Sets | always | **See my ranks** → next. **Share it** (`line`) → `/share/workout/<id>` |
| 2 `recap` | "What you earned", a `LiftRow` per ranked lift with `gain`, "Gold II to Gold III". Most gained first. `Say` `face-shock` "Hang on. Look at the squat." only when step 3 follows, else `face-smirk` "Solid work." | a lift of this workout has a rank | **Show me** when step 3 follows, else **Continue** |
| 3 `rankup` | full rays in the tier, the lift, `RankPlate` 210 with `land()`, "Gold III" in `t-d0`, "115 kg × 3. Stronger than 61% of lifters." from the percentile, Rep `trophy` | one per new rank, biggest first, **3 at most**; the third says "and 4 more" → a `Sheet` with all of them | **Let’s go** |
| 4 `streakwin` | Rep `fire`, the number, "day streak", `Week`, a line: "Next freeze in one day." / "Your best yet." / "Day one. It starts here." | the first workout of that day only | **Continue** |
| 5 `progression` | "Paid in full.", Rep `flex`, `Money` "30 Spark", "Spend it in the store"; Level card: `Progress`, "+268 XP" and the lines | something was paid | **Continue** |
| 6 `medalwin` | rays, `Medal` 230, name and sentence from `medal-words.ts`, "and 1 more" | an earned count grew. Several: the highest step only | **Put it on my profile** → `gameApi.equipMedals`, `toast` "It’s on your profile."; **Nice** (`line`). Both → next |
| 7 `levelup` | full `night` rays, "Level up", the number at 150 px, Rep `cheer`. "New in the store: the Night Gym theme." only at level 13; else "Next stop: level 14." | the level grew. Two levels at once: the new one | **Back to home** |

The last step that is there has **Back to home** → `/home`. `feel('rankup')` and `sfx('celebrate')` on steps 3 and 7 only, once each.

- **Three medals shown already:** `medalwin` puts the new one in and takes out the oldest of the three: id is `<family>:<step index>`, for example `volume:1`. Offline: the button is off, `why` "Needs a connection."
- **Streak and week** come from `gameApi.me().streak` and the trained days of `workoutsApi.getHeatmap(year)`; first day from `weekStart`. "Next freeze": every 7 days, 2 at most; with 2 saved: "Two freezes saved. That’s the most." 
- **Waiting** on step 1: the button works. Then `Bone`s in the shape of step 2 with "Counting your ranks…"; after 8 s: "This is slow. Your workout is safe." with **Back to home**.
- **Offline** on step 1: "Your ranks fill in when you’re back online.", the button is **Back to home**. Back online with the page open: it becomes **See my ranks** by itself. Closed: `pendingWin()` gives it to Home, and opening the address later shows everything.
- **Refused or phone full:** the F-B4 line shows on step 1. Celebrate nothing that isn't saved.
- **Not mine or not there:** "This workout is gone." with **Back to home**.
- `Moment` handles less motion, 320 px and 200% text: the page scrolls, the button stays visible.

### `app/(tabs)/share/[kind]/[id]/page.tsx`: "Show off"

`/share/workout/<workout id>`, `/share/rank/<exercise id>`, `/share/streak/me`, `/share/medal/<volume:1>`. Squads D and E link here. `?from=<workout id>` gives the chips and the back arrow: `BackBar` parent `/workout/summary/<from>?step=1`; for a workout without it `/profile/history/<id>`; rank `/ranks/lift/<id>`; streak `/profile/calendar`; medal `/profile/medals`.

- `ChipRow` **Workout**, **New rank**, **Streak**: only from a workout, only those it has. Choosing swaps the address with `replace`.
- `lib/share-picture.ts`: `drawShare(kind, data, unit): Promise<Blob>`, a canvas of 1080 × 1350: `rush` card with "Leg day", three numbers (min, lifted, records), Rep `trophy`, the wordmark. Rank: the tier's colour, the plate, "Gold III", the lift and set. Streak: `fire`, the number. Medal: the medal and its name. Wait for `document.fonts.load` of both families and the pictures (own files only, or the canvas is locked). Long names get smaller, then "…". Colours are fixed: Ink or Chalk make no difference.
- **No bodyweight, no time of day, no place in the picture, ever** (64).
- The page shows that same picture as an `<img>` with a full `alt`, so what you see is what you send. While drawing: a `Bone` of that shape. Failed: `ErrorState` "the picture".
- **Share**: `navigator.share({ files })` when `navigator.canShare` says yes, then back. Closing the phone's own sheet is not an error: stay. Not supported: this button is **Save picture** and the second one is left out.
- **Save picture** (`line`): downloads "reprush-leg-day.png", `toast` "Saved to your downloads."
- Offline: works from the phone's own numbers and saved answers.

## Edge cases

**3** offline. **14** full. **19** reload, two tabs: one payout. **21** a lift by name. **48** "Reps above 12 count as 12." on step 2 when the best set had more. **50** Olympian: "Olympian", no division. **60** second workout of the day skips step 4. **64** the picture. **99** less motion. **102** 1,284 t and level 100.

## Prove it

`node --experimental-strip-types tools/checks/win.mjs` runs `winOf` on: nothing gained; five new ranks; a first rank; a level and two medals at once; `before` null; `tracked` off; claimed quest in between. For each: the XP lines add up to the total, and the list of steps is right.

On 4120, 390 and 320 px, Ink and Chalk:
1. A strong squat: steps in order; compare XP and Spark with `GET /gamification/me` before and after.
2. A second workout the same day: no streak screen.
3. A weak workout: 1, 2, 5, Home.
4. Offline finish: step 1 with real minutes and sets, Home. Online: `/workout/summary/<temp id>` shows all of it.
5. Reload on every step; type `?step=6` without a medal: the next one that exists.
6. The phone's Back on step 3: Home.
7. Share and Save picture: the file opens, is 1080 × 1350, both units right.
8. `bash tools/check.sh`: ALL CHECKS PASS.

Delete `app/workout/summary/`, and `components/workout/exercise-progress.tsx` when nothing uses it.

## Not in this piece

The card on Home for a win you haven't seen (D, with `pendingWin()`). Rewards on the server.

# F-D8: the once-only moments

**After F-D2 and F-D3.** Uses the pages of F-D4 and F-D6. Frontend only; what happened is sample data until the server can tell.

**Goal.** Tell someone the big news once: a goal reached, a streak lost or saved, a league result, a rank about to slip. Never two on top of each other, never over a workout.

**Screens:** `goaldone`, `lost`, `freeze`, `promoted`, `relegated`, `slipping`. They have no address.

## Read first

- `F-D0-answers.md`: "Every Strength screen", `lib/api/moments.ts` and how to preview one. `docs/v3/contracts/strength.md` section 7: kinds, order, data.
- `docs/brand-anime/round-3/build/screens-c.js` 86, 98–100; `screens-b.js` 89–90. Pictures: `preview/edge-cases.png`, `preview/home.png`, `preview/ranks.png`.
- `contracts/kit.md`: `Moment`, `Sheet`, `Rays`.

## Build

### `lib/moments.ts`

```ts
useMoment(quiet: boolean): { moment: Moment | null; done: () => void }
```

- Asks `momentsApi.take()` once each time the page opens, 600 ms after its own data is on screen, so nothing flashes past.
- Doesn't ask when: `quiet`; a workout is running (`getActiveSession()`); offline; the page is hidden; anything else is open over the page (a kit sheet or question); or another moment was shown less than 5 minutes ago. That last one lives in the module, so Home then Ranks never shows two in a row.
- Taking marks it as shown, so ask only when it can be shown at once. An answer that arrives after the page is left stays in the module and is shown on the next visit to Home or Ranks.
- A failed request says nothing. Unknown kinds are ignored.
- The rules are one pure function, `mayAsk(state)`, with `__selfcheck()`.

### `components/strength/moments.tsx`

`<Moments quiet?: boolean />` draws whatever `useMoment` gives. Mounted once at the end of `(tabs)/home/page.tsx`, with `quiet` on the `first` face, and of `(tabs)/ranks/page.tsx`. No other page mounts it.

| Kind | Looks | Words | Buttons |
|---|---|---|---|
| `goal_reached` | `Moment`, tone `done`, `Rep trophy` 320, the target in `t-d1` | "You said you would." "Bench press, 100 kg. Five days early." On the day: "Right on the day." No date: just the goal. Bodyweight: "80 kg, held." or "80 kg. There it is." Habit: "32 workouts in 8 weeks." | chalk "Set the next one" → `/goals?new=1`. Line "Share it": lift → `/share/rank/<exerciseId>`, habit → `/share/streak/current`, bodyweight: no share button |
| `goal_missed` | `Dialog`, `face-wink` | "Time's up on 100 kg." "You got to 96. That's not nothing." | "Try again" → the matching form filled in, as in F-D6. "Not now" closes |
| `streak_lost` | page-sized `Sheet`, `Rep sad` 340 | "12 days. Gone." "It happens to everyone. Your ranks are still here, and so am I." One day never counts as lost | "Start a new streak" → `/workout`. Line "Later" closes |
| `freeze_used` | page-sized `Sheet`, `Rep sleep` 320 | "I covered for you." "You missed Thursday, so I spent a freeze. Streak's still 12. One freeze left." None left: "That was the last one." More than six days ago: the date | "Thanks, Rep" closes |
| `league_result`, up | `Moment`, tone `diamond`, `Rep cheer` 320, "Steel League" | "Moved up." "You finished 4th of 30 with 340 LP. New week, new rivals." | chalk "See the league" → `/ranks?tab=league`. Line "Share it" → `/share/rank/bodyrank` |
| `league_result`, down | page-sized `Sheet`, `Rep sleep` 300 | "Down a league." "Quiet week. You're in Copper League now. Your ranks haven't changed, and Monday's a clean slate." | "See the league" → `/ranks?tab=league` |
| `league_result`, stay | nothing is shown | | |
| `rank_slipping` | `Sheet`, `RankPlate` 220 | "Your deadlift misses you." "26 days without one. In 4 days it starts losing points. One good set fixes it." Already slipping: "31 days without one, and it's losing points. One good set fixes it." `others` above 0: "Two more are getting restless." | "Add it to today" → `/workout?lift=<exerciseId>`. Line "Not today" → `/ranks` |

- "Page-sized" is `Sheet` with its picture in `art`, everything centred, its close button and Back working. Closing by any way is the second button, or the only one.
- Lift names from the catalogue can be long ("Barbell Deadlift"): from 24 letters on, "One of your lifts misses you." and the name in the text.
- `ordinal(n)`: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, in the file with a check. Numbers one to ten as words in sentences.
- Wins: `sfx`, and `feel('commit')`. `feel('rankup')` is for ranks only. The sad ones are silent and still.
- After any button `done()`, then go. Coming back does not show it again.
- Weights through `useFormat()`.

## Edge cases

- **57** one at a time, five minutes apart, never over a workout; the server decides once per account.
- **58** reached and missed have their own words. **50** Olympian lifts never slip in the words: the plate shows no division.
- **89** a failed or late answer changes nothing on the page. **93** Back closes it and stays on the page. **99** no rays or bounce, same words.
- **95, 96, 97** at 320 × 568 with 200% text the picture shrinks to 150 px first, then the text scrolls; the buttons are always visible.
- **100** focus moves to the title, and back to the page after.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

As `test@reprush.test`, for each kind: in the console `localStorage['reprush.moment'] = 'streak_lost'`, reload `/home`. It appears once; press each button on two goes and check where you land; reload: nothing.

1. `streak_lost,freeze_used`: only the first. Go to Ranks at once: nothing. After five minutes: the second. To skip the wait, shorten the gap by hand and put it back.
2. `league_result`, then `league_result:down`, opened on `/ranks`.
3. Start a workout, set `goal_reached`, open Home: nothing. Finish or bin the workout, open Home: there it is.
4. Open a sheet on Ranks within the first half second: the moment waits for the next visit.
5. Compare each with its picture, Ink and Chalk, 390 and 320 px.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

Working out what happened: the server's part. Taking `goal_reached` at the end of a workout: squad B may call `momentsApi.take(['goal_reached'])` on its last Win screen and draw it with `components/strength/moments.tsx`, which exports `MomentView { moment, onDone }`.

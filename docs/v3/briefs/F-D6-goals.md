# F-D6: goals

**Needs** F-D0, the kit, the new shell, and F-B1 (its `LiftPicker`, in `components/workout/lifts/lift-picker.tsx`). Beside F-D2 to F-D5 and F-D7. Frontend only; every goal is sample data until the server learns dates and habits.

**Goal.** Let someone aim at a number, a bodyweight or a habit, see whether they will make it, and look back at old ones. The first goal takes under half a minute.

**Screens:** `goals` and `nogoals` `/goals`, `newgoal` sheet, `setgoal` `/goals/new/strength`, `bwgoal` `/goals/new/bodyweight`, `habitgoal` `/goals/new/consistency`, `pastgoals` `/goals/past`.

## Read first

- `F-D0-answers.md`: "Every Strength screen", `goalsApi`, `lib/local-day.ts`. `docs/v3/contracts/strength.md` section 6: `Goal`, and the words of each refusal.
- `docs/brand-anime/round-3/build/screens-b.js` 30–32, `screens-c.js` 83–85, 87–88. Picture: `preview/home.png`.

## Build

### `/goals`

`BackBar title="Goals" parent="/home"`, end: plus, "New goal". `?new=1` opens the sheet and leaves the address.

One card per goal, soonest first:

- **Lift, bodyweight:** title, "Estimated max now" or "Bodyweight now", value in `t-d1`, `Gauge` with the percent. `Line` with `target` and, when `forecast.expectedDay` exists, `forecast`. Under it "Target 100 kg" and "19 days left" ("Last day today" at 0). Fewer than 2 points: no line.
- One line from the forecast: on track "On track for 9 January." Behind "At this pace, 97 kg by then." `onTrack` null: nothing.
- **Consistency:** title, `Progress` in `done`, "4 of 5 this week", "Week 6 of 8".
- `IconButton more` on each: `ask` "Drop this goal?", "It moves to past goals. Your lifts stay.", yes "Drop it", no "Keep it", `danger`. Then toast "Goal dropped."

`Say pose="face-smirk"` about the first lift goal: "4 kg to go. That's two small plates and some nerve." for 5 kg or less; "20 kg to go. Bit by bit." for more. Only consistency: "4 of 5 this week. One more and I'll shut up." Nothing fits: no bubble.
Line button "Add a goal", then quiet "Past goals" → `/goals/past`. Ten goals: the button is off, "Ten at once is plenty. Finish one first."

**`nogoals`:** `EmptyState pose="point"`, "Aim at something.", "A goal gives every workout a point. Pick one and I'll keep score.", "Set a goal" opens the sheet, quiet "Past goals" when there are any.

### `newgoal` sheet

Title "New goal", "What's the mission?" in `t-d1`. Three `ListRow`s in cards: Strength "Hit a number on one lift", `dumbbell` → `/goals/new/strength`. Bodyweight "Reach a weight and hold it", `scale` → `/goals/new/bodyweight`. Consistency "Turn up, week after week", `cal` → `/goals/new/consistency`. `Rep pose="point" height={230}`, left out under 700 px of height. Closing: `/goals`.

### The three forms

`parent="/goals?new=1"`, so Back is the sheet again. `useUnsavedGuard` from the first change. Foot "Set this goal": `goalsApi.add`, `feel('commit')`, → `/goals` (replacing the form, so Back doesn't reopen it), toast "Goal set." A refusal shows `errorWords` in `rush-text` above the button and keeps everything typed.

**Strength.** `BackBar title="Strength goal"`.
- Row with the lift, "Best 80 kg × 6" or "Not done yet", opens `LiftPicker`. `?lift=&weight=&reps=` fills the form. First lift: your best-ranked barbell lift, else bench press.
- `Stepper`s Weight and Reps (1 to 12). Start: one rep at your estimated max plus 5%, up to a loadable weight. Bodyweight lifts: added weight 0 and your best reps plus 2.
- `TextField type="date"` "Target date", starts 8 weeks from today; tomorrow to three years.
- Two `StatTile`s: "Target max" from `maxOf`, "Days left".
- `Say`, height 92, one line: 100 kg or more for the first time in this lift, `face-shock` "Three digits. Bold. I like it."; at or under your best, `face-wink` "You've got that already. Go higher." and the button is off with the same words; more than 25% above it in under 60 days, `face-grit` "That's a lot, fast. I'm in if you are."; otherwise `face-smirk` "Doable. Annoying, but doable."

**Bodyweight.** `BackBar title="Bodyweight goal"`.
- `Say pose="face-smirk"`: "Up, down or steady. Your call, no opinions here."
- `Ruler` with kg and lb: 30 to 300 kg, step 0.1 kg or 0.2 lb. Changing the unit here changes only this ruler. Starts at your weight now.
- Card: "Now" with the newest entry; "Target date", starts 10 weeks from today; "Pace" with "0.3 kg a week".
- Direction comes from the number: within 0.2 kg of now is `hold`, "Hold it here". The pace line: hold "Steady"; up to 0.5% of bodyweight a week "Steady and realistic"; up to 1% "Quick, but it can work"; above that "Too fast to be good for you", and a line under the card "Try <date that gives 0.5%> instead.", tappable, which sets that date. Never blocked, never a word about looks.
- No bodyweight known: "Now" reads "Add it", opens `LogWeight` (F-D7) if merged, otherwise → `/profile/health`; the button is off until then.

**Consistency.** `BackBar title="Consistency goal"`.
- `Say pose="fire"`: "Showing up beats showing off."
- "Workouts a week": five big buttons 2 to 6, a radio group, starts at 4. "For how long?": `ChipRow` 4, 8, 12 weeks, starts at 8.
- Card: "That's 32 workouts", "Done by 20 February". Weeks start on the coming Monday, or today when today is Monday; done by the last Sunday.

### `/goals/past`

`BackBar title="Past goals" parent="/goals"`. One divided card, newest first. Achieved: green box with `trophy`, "Reached 4 October", "Done". Missed: `cal`, "Ended 30 June at 112 kg", "Try again" → the matching form filled in (a missed habit → `/goals/new/consistency?perWeek=&weeks=`). Removed: "Dropped 3 May". `more` on each: `ask` "Delete this one?", "It goes for good.", yes "Delete it", no "Keep it", `danger`. Empty: `EmptyState pose="clipboard" title="Nothing here yet." body="Finished goals land here, trophies and all."`, "See your goals" → `/goals`.

## Edge cases

- **58** missed, done and "already there" are three different sets of words, above. A goal reached early sits in past as done, with its real day.
- **59** losing weight fills the gauge from 0 to 100 as well. Going the wrong way is 0, not negative.
- **38** 29 February and typed dates such as 31 June are refused by the date field; "Pick a day from tomorrow to three years from now."
- **92** two taps make one goal. **94** guard on all three forms. **91** pages open from saved data; "Set this goal" and "Drop it" need a connection.
- **101** titles in the person's unit, from `weightKg` and `reps`. "100,5" works.
- **95, 97** the date field and the foot stay visible with the keyboard open at 320 px.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

1. `/goals`: two sample goals. Plus, each of the three types, Back at each step: sheet, then goals, then Home.
2. Strength 100 × 1: "already there" or accepted, as your best says. A date of today: refused in words. After setting: it is in the list and on Home; Back from the list goes Home, not to the form.
3. Bodyweight 5 kg down, then 5 kg up: pace and direction right. Ask for 10 kg in two weeks: the warning and its better date.
4. Drop all goals: `nogoals`. Past shows them as dropped. "Try again" fills the form.
5. `lb`, 320 px, Chalk, 200% text. `localStorage['reprush.sample'] = 'fail'`: error with Try again, the form keeps its numbers.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

"Goal reached" and "goal missed" pop-ups (F-D8). Goals that survive a reload: that is the server's work, listed under `SAMPLE:`.

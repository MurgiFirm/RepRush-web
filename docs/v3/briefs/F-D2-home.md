# F-D2: Home

**Needs** F-D0, F-D1, the kit (P1-A1 to A4) and the new shell mounted in `(tabs)/layout.tsx` (squad A). Beside F-D3 to F-D7. Frontend only.

**Goal.** Replace the Home tab with the new one in all five of its faces, plus the two pages for new people. Someone opens the app and knows in one look what to do today.

**Screens:** `home`, `firsthome`, `restday`, `resume` (all `/home`), `welcomequest` `/home/welcome-quest`, `firstweek` `/home/first-week`.

## Read first

- `F-D0-answers.md`: "Every Strength screen", and `HomeSummary`, `Starter`.
- `docs/brand-anime/round-3/build/screens-b.js` 16–29 and `screens-c.js` 82, 90–91: layout and words. Pictures: `preview/home.png`.
- `frontend/src/app/(tabs)/home/page.tsx`: the page you replace. Only its data and links matter.
- `frontend/src/lib/active-session.ts`, whole: the running workout on this phone. `materializeSets` in `frontend/src/lib/offline/workout.ts`.

## Which face

`frontend/src/components/strength/home-face.ts`, pure, with `__selfcheck()`. First that fits:

| Face | When |
|---|---|
| `resume` | `getActiveSession()` has one, or the server says `today.state === 'resume'`. The phone wins when both do |
| `first` | `user.bestStreak === 0`: nobody with a finished workout has 0 |
| `rest` | `recovery.status === 'rest'` |
| `home` | otherwise |

The phone's workout is read in a layout effect with `subscribeActiveSession`, so finishing or starting one changes Home at once, without signal too.

## Build

`(tabs)/home/page.tsx`: `Screen title="Home" top={<TopBar />}`. Data: `home/summary`, `game/me` (weekly quests), `goals/active`, and `homeApi.starter(user)` under `home/starter` only while the account is under 7 days old or the face is `first`. One card failing never takes the others down: `Loaded` round each.

**The first card,** a hero `Card`:

| Face | Tone | Words | Rep | Button |
|---|---|---|---|---|
| `home` | rush | "Today, about 55 min", title, focus line | `point` | chalk "Start workout" |
| `first` | rush | the same | `point` | chalk "Start workout" |
| `rest` | surface | "Today", "Rest day", "Growing happens now. I'm helping." | `sleep` | line "Train anyway" |
| `resume` | chalk | "Still running, 24:45", title, "6 sets done. I haven't put the bar down." | `lift-3` | rush "Get back to it" |

- Minutes: `last14.durationMin / last14.workouts`, to the nearest 5, when `last14.workouts >= 3`. Otherwise just "Today".
- Focus line: up to three `focus` labels in lower case with the first letter large: "Quads, glutes, hamstrings." When it has legs and no arms, add "No, you can't swap it for arms." With no focus, show `subtitle`.
- With `suggestedWorkouts` off in the preferences (`getPrefs()`): title "Your call", line "Pick anything. I'll count.", and Start goes to `/workout`.
- Start: `/workout?routine=<today.routineId>&start=1`, or `/workout?start=1` without one. The builder (squad B) starts at once on `start=1`; until it does, it opens ready to start.
- Train anyway: `/workout`. Get back to it: `/workout/session/<id>`, through `resolveSessionId`.
- The clock ticks once a second with `clock()`, from `startedAt`. A workout known only to the server has no start time: "Still running". Over 12 hours: "Started <day(startedAt)>".
- Sets: working sets in `materializeSets(id)`. 0: "No sets yet. The bar's getting cold." 1: "1 set done." Only on the server: "I haven't put the bar down."

**Under it, in order:**

1. **Quests.** `Card` with icon `list`, `Progress` in `fire`, count. `first`: "Welcome quest", "3 of 4" → `/home/welcome-quest`, then "First week", "0 of 5" → `/home/first-week`, then `Say pose="wave"`: "First one's the hardest. After that you're just showing off." Nothing else on this face. Other faces: "Weekly quests", "1 of 3" (done ones) → `/profile/quests`, and "First week" under it while `starter.week` isn't null. All three done: "All done. New ones Monday."
2. **Recovery.** `SectionHead` "Recovery", a battery and `BodyFit side="both" height={230}`. Not tappable.
   - Battery: 54 wide, 150 high, filled to `readiness` from the bottom, `role="img"`, "Recovered 70%". Fill `done` when ready, `fire` otherwise. It is only used here: keep it in the page.
   - Fills: `fatigue` 0.5 and up `fire`, 0.15 and up `warm`, below that nothing.
   - Chip: "Ready to train" in green, "Recovering" or "Rest" in `fire-bg`. Beside it one line: up to two fresh muscle groups and the most tired one, "Legs are fresh. Chest needs one more day." The most tired muscle needs "a few hours" under 0.3, "one more day" under 0.7, "two more days" above. Nothing tired: "Everything's fresh. Pick anything."
   - Names by group (`GROUP_LABEL`), and "is" or "are" from a small list in the file: legs, shoulders, arms "are"; chest, back, core "is".
3. **Goal** (`home` only). First of `goals/active`. Title, action "All goals" → `/goals`, `Gauge`, the current value with "Estimated max", "Bodyweight" or "This week", and "19 days left". The whole card goes to `/goals`. No goal: one `ListRow`, icon `trophy`, "Set a goal", "Something to aim at" → `/goals`. No `daysLeft`: leave the line out. A weight goal in pounds builds its title from `weightKg` and `reps`.
4. **Last 14 workouts** (`home` only). Action "Stats" → `/profile/stats`. Volume in `t-d1`, trend "Up 12%" in `done-text`, "Down 8%" in `mute`, "Same as before" within 2%, nothing when null. `Bars` from `sparkline`, last one marked. Then three values: time, records, bodyweight. No bodyweight: "Add" → `/profile/health`. Fewer than 14: title "Your workouts so far".
5. **Two tiles** (`home` only): "Leaderboards", `trophy` → `/friends?tab=boards`. "Calculator", `plate` → `/ranks/calculator`.

`restday` and `resume` show the hero, quests and recovery only.

**`/home/welcome-quest`.** `BackBar title="Welcome quest" parent="/home"`. `Rep pose="clipboard" height={220}`. Title by tasks left: "One left.", "Two left.", "Three left.", "All done." A card of `ListRow`s with `Tick`: done ones lead nowhere. Open ones: reminders → `/settings/notifications`, lifter → `/profile/edit`, workout → `/workout`. Reward row: `Spark`, "150 Spark and 100 XP", "Plus the title “Fresh Meat”". Foot: "Go and finish it" goes where the first open task goes. All done: "Collect 150 Spark" → `collectStarter('welcome')`, `sfx`, `feel('commit')`, toast "150 Spark is yours.", `statsChanged()`, back to `/home`.

**`/home/first-week`.** Same build. `Rep pose="run" height={210}`, "Survive a week.", "3 of 5 done, 4 days left" from `left(endsAt)`. Friend → `/friends/add`, second → `/workout`, ranks → `/ranks`, share → `/share/workout/<lastWorkoutId>`, or `/workout` without one, streak → `/profile/calendar`. "300 Spark and 250 XP", "Plus the title “Still Here”". The button appears only when all are done: "Collect 300 Spark".
Opened with nothing left to show (collected, or the week is over): `EmptyState pose="face-wink" title="That one's behind you." body="Weekly quests are where it's at now."`, button "Weekly quests" → `/profile/quests`.

**Delete** what only the old page used in `(tabs)/home/`. The Friends and Discovery feeds lived there as sub-tabs; they now belong to `/friends` (squad E). Leave `components/social/feed.tsx` alone. An address with `/home?tab=friends` or `?tab=discovery` goes to `/friends` or `/friends?feed=discovery`.

## Edge cases

- **3** a workout started without signal shows here at once, from the phone. One running on another phone shows from the server, and opens the same workout.
- **35** long routine names: two lines, then "…", never under Rep.
- **47** bodyweight here is `last14.bodyweight.kg`, the newest entry. Never `user.weightKg`.
- **57** nothing pops up over Home in this piece. F-D8 adds it.
- **88–91** bones for hero, quests and recovery. Offline with saved data: everything shows, and the buttons still go where they say.
- **92** Start twice opens one builder.
- **95** at 320 px the hero stacks: words, then Rep at 120 px beside the button's edge, never over the text. `BodyFit` shrinks.
- **102** 1,284,500 kg and a 1,000-day streak stay on one line.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

1. `test@reprush.test` at `/home`: normal or rest face with real numbers. Tap every item and compare with the destinations above; Back returns to Home, same scroll place.
2. In the console, `localStorage.setItem('reprush_active_session_v1', JSON.stringify({ id: 1, title: 'Leg day', startedAt: new Date(Date.now() - 1485000).toISOString() }))`, reload: "Still running, 24:45" and ticking. Remove it: the face changes back. (If `lib/account.ts` has landed, use `setActiveSession` from the app's own flow: start a workout and go Home.)
3. The `first` face: block `/api/home/summary` with an edited answer in DevTools (Overrides), `bestStreak: 0`. Or a new account, if setup lets you make one. Both pages, all destinations.
4. `localStorage['reprush.sample'] = 'fail'`: the goal card says so with Try again, the rest is fine.
5. Network off, reload: Home still draws, with the offline line.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

Pop-ups over Home (F-D8). The goal pages (F-D6). `start=1` in the builder (B). Quests, Stats, Store (E).

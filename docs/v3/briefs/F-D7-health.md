# F-D7: health, bodyweight and supplements

**Needs** F-D0, the kit and the new shell. Beside F-D2 to F-D6. Frontend only.

**Goal.** One place for bodyweight, measurements and what you take, quick enough to use half asleep. Logging bodyweight takes three taps and works offline.

**Screens:** `health` and `nomeasure` `/profile/health`, sheets `logweight` and `addmeasure`, `supps` `/profile/health/supplements`, sheet `addsupp`.

## Read first

- `F-D0-answers.md`: "Every Strength screen", `lib/local-day.ts`, `supplementsApi.plans` and its neighbours.
- `docs/brand-anime/round-3/build/screens-b.js` 76–77; `screens-c.js` 150–153 and 179. Picture: `preview/profile.png`.
- `frontend/src/app/(tabs)/profile/health.tsx` 124–end: the calls. `types.ts` 85–115: names and units per measurement.
- `backend/src/profile/profile.service.ts` 706–755: `POST /profile/health` with `bodyweight` adds a second row for the same day and always overwrites the current weight. **So bodyweight never goes through it.**
- `frontend/src/lib/offline/body-weight.ts`: the only way to write a bodyweight. `backend/src/body-weight/body-weight.service.ts` 13–25: one entry a day.
- `frontend/src/components/dashboard/creatine-tracker.tsx`: how a dose is logged and undone.

## Build

### `/profile/health`

`(tabs)/profile/health/page.tsx`. `BackBar title="Health" parent="/profile"`, end: plus, "Add an entry". It opens `logweight` on Bodyweight, `addmeasure` on anything else.

- `ChipRow`, scrolls: Bodyweight, Waist, Chest, Arms, Neck, Body fat, Shoulders, Thighs, Hips. Kept in the address as `?m=waist`, replaced, not added. Server names: `waist chest neck bodyFat shoulder hip`; Arms is `leftBicep` and `rightBicep`, Thighs `leftThigh` and `rightThigh`. `height` is part of the profile, not shown here.
- `useLoad('health/<metric>', () => profileApi.health(metric))`. The two-sided ones load both and draw the right side, or the left when there is only that.
- **Card:** the newest value in `t-d1`, the change over the chosen time, `Line`, and a `Chip` that steps through "1 month", "3 months", "1 year", "All". Change: "Steady" within 0.5 kg or 0.5 cm, else "Up 1.2 kg", "Down 2 cm", always in `mute`: up is not good and down is not bad. One point in the window: no line, "One more and there's a line here."
- **Entries,** newest first, `MoreRows`: "82.4 kg", "Today", for two-sided ones "Right, today". `more` → `ask` "Delete this entry?", "82.4 kg on 12 December.", yes "Delete it", no "Keep it", `danger` → `profileApi.deleteHealth`, reload. Two rows on one day from before v3: both show.
- **`ListRow`** "Supplements", icon `bag`, sub "Creatine taken today" or "Nothing taken today" → `/profile/health/supplements`. On the Bodyweight chip only.
- Bodyweight entries still in the queue show at once, with "Sends when you're online": from `getQueue()` in `@/lib/offline/core` (read only), kind `bodyWeight`. One for the same day replaces the server's row.

**`nomeasure`:** no entries: `EmptyState pose="idle" title="Nothing here yet." body="Add one number a month. That's plenty."`, "Add the first one" → the right sheet. The chips stay.

### `components/strength/log-weight.tsx`

`LogWeight { open; onClose; onSaved? }`, a `Sheet`, "Bodyweight". Home, Goals and Finish may use it.

- `Say pose="face-wink"`: "Same time, same scale, no drama."
- `Ruler` 25 to 400 kg, step 0.1 kg or 0.2 lb, `kg` and `lb` switch for this sheet only. Starts at the newest entry, else 70 kg.
- `TextField type="date"` "Day", today at first, not after today, not before 1 January 2000.
- "Log it": `queueBodyWeight(kg, day)`, kg to 0.01, then `flushOutbox()`, close, `feel('commit')`. Toast for today "Logged, 82.4 kg."; offline "Logged. It sends when you're online."; for an earlier day "Saved for 12 December. Your current weight stays 82.4 kg." when a newer entry exists.
- More than 10% away from the newest entry of the last 60 days: `ask` "82.4 to 38.2 kg?", "That's a big jump.", yes "It's right", no "Fix it".

### `components/strength/add-measure.tsx`

`AddMeasure { open; onClose; metric?; onSaved? }`, a `Sheet`, "Add entry".

- `ChipRow` with the measurements above, Bodyweight left out. Arms and Thighs show a second `ChipRow` Right, Left.
- `Ruler`: cm and in, 10 to 250 cm, step 0.5 cm or 0.25 in; body fat `%`, 3 to 60, step 0.5, no unit switch. Starts at the newest value, else Waist 85, Chest 100, Arms 35, Neck 38, Body fat 20, Shoulders 115, Thighs 55, Hips 95. Changing the chip keeps nothing.
- Day, as above. "Only you can see your measurements."
- "Save": `profileApi.logHealth(metric, value, day)`, cm to 0.1, close, show that chip, toast "Waist, 84 cm. Saved." Needs a connection. Fails: `errorWords`, the sheet stays with the number.

### `/profile/health/supplements`

`BackBar title="Supplements" parent="/profile/health"`.

- **Creatine card:** "18 days in a row", from `creatineApi.getHistory(60)`: group `logs` by `localDay(loggedAt)` on the phone, not `byDate`, which uses UTC days. Counts back from today, or from yesterday when today is still open; 60 shows "60+ days in a row"; 0 says "Day one starts now". "5 g", the last dose taken before, else 5. "Taken at 8:10" or "Not yet today". `Switch` on: `logDose(amount)`; off: deletes today's doses. `Week` with this week's days, no freezes. The amount is a button to a small `Sheet` with a `Stepper`, 1 to 20 g, step 0.5; kept with `writeMine('reprush_creatine_g', …)`.
- **The others,** one divided card from `supplementsApi.plans()`: name, "400 mg, every day" or "400 mg, training days", and a `Switch` for today: `logDose(id, amount)`, or `deleteLog` for each of `logIds`. Pressing the name opens `addsupp` filled in, with a line button "Remove magnesium", asked first: "Remove magnesium?", "Its history goes too.", yes "Remove it", no "Keep it", `danger`.
- **Remind me,** about creatine: `SwitchRow`, "Every day at 8:00", time in a `TextField type="time"` that shows while it is on. `creatineApi.setReminder`. Notifications off on this phone: the sub reads "Turn on notifications first" → `/settings/notifications`.
- Line button "Add a supplement". No others yet: the card is left out.

### `components/strength/add-supplement.tsx`, sheet `addsupp`

`AddSupplement { open; onClose; plan?; onSaved? }`; squad B's "What you took" may open it. "Add supplement", or the name when changing one. Name (40, needed), Amount (`decimal`, above 0, 100,000 at most) beside Unit (`ChipRow` mg, g, mcg, IU, ml, capsule, scoop; starts on mg). "When?" Every day, Training days. "Remind me" with a time, 21:00 at first. "Save": `addPlan`, or `update` and `setSchedule`. Same name as one you have, ignoring case: "You already track that." No advice about doses, ever.

`profile/health.tsx` and `profile/consumables.tsx` belong to the old Profile page: leave them. Squad E sends `?view=health` and `?view=consumables` to the new pages.

## Edge cases

- **47** one way to write a bodyweight; Home, Goals and Health all show the newest entry. **Known limit until the server changes:** the profile's own weight, which ranks use, does not follow. Report it, don't work round it.
- **4, 92** a switch tapped twice ends where it shows; it waits for the answer. **53, 54** days are the phone's, from `lib/local-day.ts`. A dose at 00:20 belongs to the new day.
- **91** bodyweight works offline. Measurements and switches need a connection and say so.
- **94** the sheets are `dirty` after a change. **100** the ruler can be typed into. **101** 181.6 lb is stored as 82.37 kg and shows as 181.6 lb again.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

1. `test@reprush.test`, `/profile/health`: plus, 80.2, Log it. Top of the list, "Today", and on Home. Log again today: one entry, the new number.
2. A day two weeks back: the "stays" toast, and the big number doesn't change.
3. Network off, log 81: it shows with "Sends when you're online". Network on: the words go, one entry.
4. Waist: empty, add 84 cm, second entry, a line. Set `in`: 33.1 in.
5. Supplements: creatine on, off, on: one dose in `GET /creatine/today`. Add "Zinc, 15 mg, training days", change it, remove it.
6. 320 px with the keyboard open: Save is visible. Chalk, 200% text.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

Sending reminders, and one bodyweight path on the server (parked). Dose history by day. "What you took" at the end of a workout (B).

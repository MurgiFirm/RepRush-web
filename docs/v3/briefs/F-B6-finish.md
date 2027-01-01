# F-B6: finishing a workout

Screens: `finish`, `confirm`, `tag`, `took`, `privacy`.

**After:** F-B3, F-D7 (`LogWeight`, `addsupp`), F-E3 (`taggable`, `setTags`). **Beside:** F-B4, F-B5. **Kit used:** A2 `Button IconButton Card ListRow SwitchRow CheckRow OptionList TextField SearchField Stepper`; A3 `Screen Sheet Dialog Loaded EmptyState useLoad useGo useOnline toast`; A4 `Avatar useFormat mins clock`; A6 `usePrefs`.

**Goal.** Say who sees it, who was there and what you took, then finish exactly once. It works without a signal, and nothing typed here is lost if the app dies.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `frontend/src/app/workout/finish/[id]/page.tsx`: replaced whole and deleted. Keep "Save as a routine" (62–100): it is built from the **logged** sets, not the plan.
- `F-B0-phone-plumbing.md`, `queueCompleteSession`. `docs/v3/contracts/social.md` part 4, rules 1 and 2.
- `backend/src/workouts/workouts.controller.ts` 115–132: unknown `privacy` becomes nothing, which nobody else sees. `workouts.service.ts` 103–135: a second finish never moves the clock.
- `frontend/src/lib/api/supplements.ts`; F-D0 "supplements" for `plans()`. `lib/offline/body-weight.ts`.
- The look: `screens-a.js` 82, 83; `screens-c.js` 61 to 63, 76 to 78.

## Build

### `app/(tabs)/workout/finish/[id]/page.tsx`

Everything typed is kept in `reprush_finish_v1/<sessionId>` at once: `{ caption, endAt, tracked, privacy, hideBodyweight, tags, at }`. Dropped after the finish or a bin. Coming back here shows it again.

- Header: `close` "Back to the workout" → the live workout. The length `t-d2` "52:10" with `edit` "Change the length". It stands still from when the page opened: finishing is not training. `?end=<ms>` (from "Still going?") sets the end.
- **Length** sheet "How long was it?": `Stepper` minutes, 1 to 600, "Started Today 18:10". Sends `finishedAt`. Today's server ignores it and takes its own time (`// SAMPLE: finishedAt in PATCH /workouts/sessions/:id/complete`); our own screens show the phone's.
- `TextField` `lines={3}` `max={300}` "Say something", placeholder "Or let the squat talk." with the lift that had the most volume.
- **Add photo is not there** (decision 7).
- Card 1: **Tag friends**, "Nia" or "Nia and 2 others" → `tag`. **What you took**, "Creatine" → `took`. **Bodyweight**, "82.4 kg" → squad D's `LogWeight` (`components/strength/log-weight.tsx`), which queues it by itself. Showing the old number logs nothing. After it saved: "82.1 kg, today".
- Card 2: `SwitchRow` **Count towards my stats**, off: "Won’t count for ranks, streak or goals." **Who can see it**, "Friends" → `privacy`. **Save as a routine**, "Today’s lifts, sets and weights" → `routinesApi.saveRoutine`, then "Saved" and no second tap; own lifts included, warm-ups left out; needs a signal: `why` "Needs a connection."
- `foot`: **Finish workout** → `confirm`.
- No sets logged (someone typed the address): `replace` to the live workout, which shows `nosets`. Already finished: `replace` to Win 1.

### `confirm`, a `Dialog`, `face-smirk`, "Done done?"

One line of body, the first that is true: "14 sets logged. One calf raise set is still empty, and I noticed." · "14 sets logged. 3 are still empty, and I noticed." · "14 sets logged. All of them. Look at you." **Finish and rank me** · **Go back** (`line`) → the live workout.

Finish and rank me, in this order:
1. `queueCompleteSession(id, { caption, privacy, tracked, hideBodyweight, finishedAt })`. **False:** it was finished already (another tab): go on to 4, send nothing else.
2. Tags: `setTags(id, userIds)`; the queue's own `queueTags` replaces it when the server can store them.
3. `sfx('finish')`, `feel('commit')`.
4. `void flushOutbox()`; `useGo('/workout/summary/<id>?step=1', { replace: true })`. Never wait for the network.

`syncState().full`: stay here, "Your phone is full. Free some space, then finish. Your sets are safe while this page is open." The button locks by itself against a second tap (19).

### `components/workout/finish/`

**`tag-sheet.tsx`** "Who was there?" `SearchField` "Search friends"; `Card` of `CheckRow`s with `Avatar` 48 from `taggable()` in `lib/api/people.ts`; chosen ones first when it opens; `MoreRows` after 20. `foot` **Tag Nia**, **Tag 3 friends**, or **Done** with none. 10 at most: the 11th is refused with `toast` "Ten is plenty." No friends: `EmptyState` `idle` "Nobody to tag yet.", "Add a friend, then drag them to the gym.", **Add a friend** → `/friends/add`. Offline: the saved list.

**`took-sheet.tsx`** "What you took". `CheckRow` per supplement from `supplementsApi.plans()`, "5 g"; creatine first, from `creatineApi`, which has its own table. Already logged today: ticked, "Logged at 08:10". `line` **Add something else** → squad D's `addsupp` sheet from F-D7. **Save**: logs each newly ticked one with `logDose`, takes back unticked ones with `deleteLog`. Needs a signal; offline the rows are off, `why` "Needs a connection.", and the finish goes on without them. One fails: it unticks itself, `toast` "Couldn’t log caffeine. Try again."

**`privacy-sheet.tsx`** "Who sees this?", used by squad E's own post too:

```tsx
<PrivacySheet open onClose value={{ privacy, hideBodyweight }} onSave={(v) => Promise<void> | void} />
```

`OptionList`: `globe` **Everyone** "Shows up in Discovery" = `discovery`; `friends` **Friends** "Just your crew" = `friends`; `lock` **Only me** "Still counts for ranks" = `private`. `SwitchRow` **Hide my bodyweight**. **Save**. A workout starts on Friends, or on Only me when `postWorkouts` is off. **Never on Everyone by itself** (63); `autoShare` is no longer read. `hideBodyweight` starts from the preference and is sent; today's server ignores it (`// SAMPLE: hideBodyweight in PATCH …/complete`).

## Edge cases

**3** the whole page offline. **14** full phone. **19** `queueCompleteSession` false. **47** bodyweight goes the one way it always goes. **63** never Everyone. **64** the switch. **76** no friends, 500 friends. **94** nothing asks on leaving: it is all kept. **101** bodyweight in lb with a comma.

## Prove it

On 4120, 390 and 320 px, Ink and Chalk:
1. Type a caption, tag Maya, kill the tab, open the workout, Finish: all there.
2. Double tap **Finish and rank me** with the network slowed: one `PATCH`.
3. Two tabs both on `confirm`: finish both. One finish, one Spark payout (`GET /gamification/me` before and after).
4. Offline from the first set to Win 1. Online: caption, privacy and sets are on the server.
5. `postWorkouts` off: starts on Only me. Choose Everyone: it shows in Discovery after sync.
6. Bodyweight untouched: no new entry. Set in lb, offline: right kg on the server after sync.
7. Save as a routine with an own lift: opens in the builder with that lift.
8. `bash tools/check.sh`: ALL CHECKS PASS.

Delete `app/workout/finish/`.

## Not in this piece

Photos (decision 7). The Win screens (F-B7). Changing a post later (E).

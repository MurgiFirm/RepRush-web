# F-E8: history, a past workout, editing it

**Needs:** F-E5, F-E0, **F-B0** (squad B's queue: `queuePutSet`, `queueRemoveSet`, `queueBinSession`), A1 to A4. **Beside:** F-E3, F-E4, F-E6, F-E7, F-E9, F-E10.

**Goal.** Every workout you ever did, readable, repeatable, and fixable when you typed 1,100 instead of 110. This is people's real training: **nothing on these screens is sample data, and no change may lose a set.**

**Screens:** `history` `emptylog` `pastworkout` `deletework`, new `editpast`.

## Read first

`contracts/workout.md` part 1, "Editing a past workout" and "On the phone". `briefs/F-B0-phone-plumbing.md`: what the three functions do. `contracts/social-screens.md`: `historyApi`. Design: `screens-c.js` 139–141, `screens-b.js` 92; `preview/profile.png`, "Lifts and history". Old code: `app/progress/page.tsx` 200–240, `app/workout/summary/[id]/page.tsx`. RR-003 in `docs/v2/ISSUES.md`.

Tried on the running server: a set can be added to and removed from a finished workout, and the workout keeps its day and end. Removing the last set deletes the workout. `DELETE /workouts/sessions/:id` works on finished ones.

## Files

`app/(tabs)/profile/history/page.tsx`, `history/[id]/page.tsx`, `history/[id]/edit/page.tsx`; `components/history/{workout-row,set-sheet}.tsx`; `lib/past-edit.ts` (pure). One change in `lib/api/history.ts`: the filter under `deletework`.

## `history` and `emptylog`, `/profile/history`, parent `/profile`

- One `SectionHead` per month, "December", with "17 workouts" → `/profile/calendar?month=2026-12`. Then a `Card` of `ListRow`s: icon box `dumbbell`, `workoutName` title, sub "Today, 52 min" (`day`, `mins`), end `volume`, and a small `trophy` with the number when it had records. Row → `/profile/history/<id>`.
- 20 at a time with `usePaged`, cut on the phone. Months don't break at a page edge.
- `tracked: false` from the server: sub adds "Not counted". Imported ones, once the server says so: "Imported".
- Workouts finished on this phone and not sent yet are on top, sub "Waiting for signal", from the queue; they open too.
- `emptylog`: `EmptyState` `clipboard` 320, "Blank page.", "Finish one workout and this fills up with graphs. You'll love graphs.", "Plan my first workout" → `/workout`. `/profile/stats` and `/profile/lifts` show the same (F-E9).

## `pastworkout`, `/profile/history/[id]`, parent `/profile/history`

- `BackBar` with the workout's name, `end` `more` "Options". Under it "Saturday 19 December", with "18:04 to 19:02" in small. Tiles: Minutes, Lifted, Records.
- A `Card` per lift, in the order it was done: name → `/profile/lifts/<key>`, "Set 1 … 110 kg × 3" with `useFormat().set`. Warm-ups first, "W", in `mute`, left out of "Lifted". A record set has `trophy` and "Record". A lift that isn't in the catalog shows by its stored name, without a link (21).
- Notes, when there are any, in their own card.
- `Button` "Do it again": squad B's `fillBuilder({ title, lifts })` from `lib/workout/draft.ts` (F-B2) with the working sets of this workout, then `/workout` when it gives true. If F-B2 isn't merged yet: with a `routineId` → `/workout?routine=<id>`, else leave the button out and say so in your report. **Never a button that starts something else.**
- Options, a `Sheet`: "Edit workout" → `editpast`. "Share as a picture" → `/share/workout/<id>`. "See the post" → `/friends/post/<id>`, only when it's shared. `Button line` "Delete workout" → `deletework`.
- `null`: "This workout isn't here.", "It may have been deleted.", "Back to history".

## `deletework`

`ask`: `face-shock`, "Delete leg day?", "Its 14 sets go for good. Your ranks and streak will be worked out again without it.", yes "Delete it", no "Keep it", `danger`. "Delete it": `queueBinSession(id)`, → `/profile/history` with `replace`, toast "Leg day is deleted." It is gone from the list at once, also without a signal, because `/profile/history` leaves out every session with a `binSession` op in `getQueue()` (`lib/offline/core.ts`; redraw with `subscribe`). Read the id the way F-B0 stores it in the op. Do the same where F-E5, F-E6 and F-E9 use `historyApi.all()`: put the filter in `historyApi.all()` itself, once. `statsChanged()` when it's sent. Spark and rewards already claimed stay. If it was shared, the question adds "Its post and comments go too."

## `editpast`, `/profile/history/[id]/edit`, parent the workout

`BackBar` "Edit leg day". No Rep. First line: "Ranks, records and streak follow what you save."

- A `Card` per lift with a row per set: "1", "110 kg × 3", `more`. Tap the row → `set-sheet`. "Add a set" (`line small`) under each: starts as a copy of the lift's last set. "Add a lift" opens squad B's `LiftPicker` (F-B1); until that is there, leave the button out.
- `set-sheet`, a `Sheet` "Back squat, set 2": `TextField` "Weight" `decimal` in the person's unit, `TextField` "Reps" `number`, `Switch` "Warm-up", `foot` "Done", and "Remove set" `line`. Limits: 1 to 500 reps, 0 to 1,000 kg. "500 reps is the most for one set." Above 1.5 times their best on that lift: asks "1,100 kg, really?", yes "Yes, 1,100 kg", no "Let me fix it".
- Nothing is saved until "Save changes". A changed set has a `rush` dot, a removed one is struck through with "Put back". `useUnsavedGuard`.
- **Save:** `lib/past-edit.ts` compares before and after: `changes(before, after): { put: DoneSet[]; remove: string[] }`. Unchanged sets are not sent. For each `put` call `queuePutSet`, then for each `remove` `queueRemoveSet`: always puts first, so a cut connection can only leave a set too many, never one too few. A set from the server has the uid `srv-<id>`. A changed set keeps its number; after a removal the numbers behind it move up, and those sets count as changed. Before the first edit, call `cacheSession(id, data)`, or the queue doesn't know the old sets.
- → `/profile/history/<id>`, toast "Saved. Ranks are catching up." Offline: "Saved on this phone. It'll send later." The page draws from `materializeSets`, so the new numbers show at once.
- Removing the last set, on Save: "That's the last set. Deleting it deletes leg day.", yes "Delete leg day", no "Keep it": then it's `queueBinSession`.
- A set the server refuses shows "Couldn't be saved" with the reason, and Try again.
- Two phones: load the workout again just before saving. If it changed since opening: "This workout changed on another phone.", "See the new one", and what was typed stays until they leave.
- What can't be edited here: day, length, name. Say it once at the bottom: "The day and the length stay as they were."

## Edge cases

**4** a lost answer: one set. **10, 11** limits and the question. **12** warm-ups. **15** the same lift twice stays two cards, by order. **19** Save twice sends once. **20** ranks, medals, history and calendar follow; the claims stay. **21, 35, 88–91, 94, 101**.

## Prove it

`tools/checks/f-e8.mjs` runs `past-edit.ts`'s self-check: nothing changed, one changed, one removed in the middle, a warm-up switched on, the same lift twice, all removed.

Then by hand, before and after with `GET /workouts/sessions/:id`:

1. Change 77.5 × 8 to 80 × 9: same number of sets, volume and rank follow, the day is the same.
2. The same with the network cut after the first request, then back: no set lost, none double.
3. Remove set 2 of 4: numbers 1, 2, 3. Remove all: it asks, the workout is gone from history, calendar and feed.
4. Delete offline: gone; reload offline: still gone; online: gone on the server.
5. In pounds: open a set of 61.25 kg and press Done without a change: nothing is sent.
6. 1,100 kg asks; 1,001 is refused with words.
7. Robot: `--only history,emptylog,pastworkout,deletework`. `bash tools/check.sh`.

## Not in this piece

Stats and lifts (F-E9). The live workout, the picker (B). Changing the day.

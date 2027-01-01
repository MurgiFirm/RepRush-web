# F-E0: the data behind squad E's screens

**Can start now. Needs no kit piece**, only `frontend/src/lib/sample/index.ts` (`sample()`, described in P1-A3). If it isn't in your copy yet, make it exactly as P1-A3 says and tell the Director. Every other F-E piece waits for this one.

**Goal.** One set of typed functions and pure helpers that all of squad E's screens call. No screen changes and none may look different afterwards.

## Read first

- `docs/v3/contracts/social-screens.md`, whole: it is what you build. `social.md` parts 2, 3, 5 and 6 for shapes marked SAMPLE. `kit.md`, "An endpoint that does not exist yet".
- `frontend/src/lib/api/{client,social,profile,gamification,workouts,ranks}.ts`, `lib/offline/{social,rewards}.ts`, `lib/api/index.ts` is the Director's: leave it, screens import each file by its own path. `lib/api/errors.ts` comes from F-D0; if it isn't there yet, make exactly the three functions that brief describes and say so.
- `backend/src/social/social.service.ts` 190–300 and 355–700, to see what the answers mean. Read only.

## Build

**1. `lib/api/people.ts posts.ts rewards.ts me.ts store.ts history.ts notifications.ts`** as in the contract. Leave `social.ts`, `profile.ts` and `gamification.ts` alone. Types are exported from the file that returns them.

- `relations()` in `people.ts`: one shared `GET /social/friends`, kept 60 s, dropped after any friend write. `relation` in `profile()` and "is this a friend" in `posts.ts` come from it.
- `Post.completedAt`: kept when the author is me or a friend, else `null`. `day` is the local day of the server's `completedAt`.
- `profile()` builds a new object field by field. Stranger or guest: no `streak`, `records`, `versus`, `trained`, `joinedAt`. `locked`: only name, username, avatar, title, border. `as: 'stranger'` gives me the open version of my own profile with `viewer: 'self'`.
- `sayNo`: exact server message → words:

| Server says | Words |
|---|---|
| That username is taken | Someone already has that name. |
| Username must be 3–20 characters: a–z, 0–9 or _ | 3 to 20 small letters, numbers or _. |
| Name cannot be empty | You need a name. One letter will do. |
| That code does not exist | Nobody has that code. Check the letters. |
| That is your own code | That's your own code. Nice try. |
| You have already claimed a referral | You've already used a friend's code. |
| Not enough currency | Not enough Spark. |
| You already own that · Already claimed | Already yours. |
| That is already your program | That's your own routine. |
| No pending request from that user | They took the request back. |

**2. Sample data**, `lib/sample/social.ts`, `store.ts`, `notifications.ts`. Memory lives in the module: blocked ids, reported things, edited and removed posts, alerts, privacy choices, bought items, hidden profile cards, seen time. Each stand-in has its `// SAMPLE: <method and path>` line at the function in `lib/api`.

- **People in sample data are the real seeded friends**, taken from `relations()`, so links work. First friend `now`, then `today`, `yesterday`, 3 days, 9 days. The person with username `sakibk` has a private profile.
- `versus`: back squat, bench press, deadlift. Mine from `GET /ranks/exercises` (`bestWeightKg` of the first name containing "squat", "bench press", "deadlift"), theirs mine times 1.07, 0.7 and 1.02, rounded to 2.5.
- Reasons, in order: `harassment` Bullying or threats, `hate` Hate, `sexual` Sexual content, `danger` Dangerous advice (not a person), `fake` Pretending to be someone (person only), `underage` Under 13 (person only), `spam` Spam, `other` Something else.
- Store: themes Iron 300, Ember 300, Pool 450, Matcha 450, Night Gym 600 with `level: 13`; Ink and Chalk free and owned. Lifters `dev nia leo mara omar yuki`: `dev`, `nia`, `leo` and the one being worn are owned, the others 400. Names Dev, Nia, Leo, Mara, Omar, Yuki. Earned titles: Fresh Meat "Finish the welcome quest", owned; Still Here "Survive your first week", owned; Leg Day Enjoyer "Train legs 20 times"; Iron Regular "Reach a 30-day streak". A sample buy takes its price off `spark` in `all()`; the top bar keeps the server's number.
- Notifications, newest first: `request` for each real incoming request; `comment` and `reaction` on my newest post; `passed` by the first friend; `streak`; `slipping`; `quests` when a weekly quest is open; `accepted`; `trained`; `routine` → `/friends/routine/1`; then 14 more spread over 20 days, so the second page exists. Words exactly as in `social.md` part 6. The first three are unread.
- Sent routine 1: "Leg day" from the first friend, note "Try my leg day. Clear your diary for tomorrow.", Back squat 5 sets of 5, Hack squat 3 of 10, Romanian deadlift 4 of 8, Walking lunge 3 of 12, Calf raise 4 of 15. The signed-out `sharedRoutine` is the same day with no note.

**3. Pure helpers, each with `__selfcheck()`:**

- `lib/workout-name.ts`: `workoutName(type, 'title' | 'sentence')`. `Push Pull Legs Upper Lower` (any case) → "Push day", "Pull day", "Leg day", "Upper day", "Lower day"; "Full body" → "Full body day"; a name already ending in "day" stays. In a sentence the first letter of these is small: "leg day". Anything else is shown as typed in both. Empty → "Workout" / "workout".
- `lib/history-stats.ts`: `statsFor(rows, window, prefs, now)` → `{ volumeKg; workouts; averageSec; sets; favourite: string | null; bars: { label; value }[]; perWeek: { label; value }[] }`. Windows 7, 30, 182, 365 days. `analysisWindow: 'calendar'` starts at this week, this month, 1 January or 1 July, 1 January, with the week start from the preferences. Bars: days for 7 and 30, weeks for 182, months for 365. `favourite`: the lift in most workouts, then most sets, then by name. `monthOf(rows, year, month, weekStart)` → weeks of 7 cells `{ day: number | null; trained: boolean; id: number | null }`, plus workouts and seconds. `byMonth(rows)` groups history. A workout belongs to the local day of `startedAt`.
- `lib/medal-words.ts`: name, sentence and glyph for each of the 25.

| Family, glyph | Steps |
|---|---|
| `workouts`, bolt | First Rep · Regular · Fifty Deep · Part of the Furniture · Year of Iron. "Finish 50 workouts." |
| `volume`, weight | Warm Engine · Heavy Metal · Half a Million · Seven Figures · Mountain Mover. "Lift 100 t in total." |
| `level`, star | Off the Bench · Getting Serious · Double Digits · Quarter Century · Half Century. "Reach level 10." |
| `streak`, flame | Three in a Row · Full Week · Whole Month · Hundred Club · All Year. "Keep a 30-day streak." |
| `quests`, trophy | Homework Done · Teacher's Pet · Overachiever · Quest Hoarder · Nothing Left to Do. "Claim 50 quests." |

  Numbers come from the server's `tiers`, weights through `useFormat().volume`. "Half a Million" and "Seven Figures" are kilos; in pounds they are called "Half a Million Kilos" and "A Million Kilos".

**4. `lib/use-paged.ts`** as in the contract. `useLoad` comes from the kit; until A3 is merged, write against its type and say so in your report.

## Edge cases

**13 in DECISIONS** no time for strangers. **61, 62** blocked and reported things leave every list. **64** `bodyweightKg` is null everywhere. **71** never sends the same reaction twice. **76** a list of one page has `nextCursor: null`. **101** nothing in these files formats a weight.

## Prove it

`tools/checks/f-e0.mjs` against your own copy's servers. It turns the files into JavaScript with `typescript` from `frontend/node_modules`, with a small `localStorage`, and as `test@reprush.test`:

1. All self-checks run.
2. Each read function answers with every field of its type present; print one line each.
3. `profile('mayalifts')` signed out has no `currency`, `minutes`, `activity`, `volumeKg` or `joinedAt` anywhere in its JSON. Same for a stranger.
4. `profile('nobody')`, `one(999999)`, `history.one(999999)`, `sharedRoutine('NOPE12')` → `null`. `history.one(56)` has its sets and its records.
5. `block` Maya → gone from `friends`, `search('may')`, `feed` and `comments`; masked in `board('global')`, with the same number of rows. `unblock` → back.
6. `search('p')` makes no request. `invite().quests[0]` pays 25 Spark.

`bash tools/check.sh`: ALL CHECKS PASS. `/friends` and `/profile` look as before.

## Not in this piece

Any screen. Any server change. `queueTags` and `loadTaggable` (squad B's Finish needs them; F-E3 adds a sample version).

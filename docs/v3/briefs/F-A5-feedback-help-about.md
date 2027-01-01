# F-A5: feedback, help, and what's in the box

**Needs:** F-A2. **Beside:** F-A3, F-A4, F-A6, F-A7. Terms and Privacy are F-A11; whichever lands second links them. Frontend only; feedback is fully real on the server.

**Goal.** Someone with a question gets an answer without a signal, and someone with a complaint reaches a person in half a minute. The people whose work we use are named where anyone can see it.

**Screens:** `feedback` `/settings/feedback`, `thanks`, `help` `/settings/help`, `about` `/settings/about`. New, drawn here: help answer and nothing found `/settings/help/[slug]`, "What's new" `/settings/new`, the credits page `/settings/about/credits`.

## Read first

- `frontend/src/app/(tabs)/profile/feedback.tsx` 65–75 (`clientContext`), 110–180 (pictures, one after another, and why); `lib/image-compress.ts`; `docs/v2/FEEDBACK.md`.
- `backend/src/feedback/feedback.service.ts` 17–60: 4000 letters, 300 for `context`, 6 pictures.
- `ATTRIBUTIONS.md`, `docs/brand-anime/round-3/build/body/LICENSE.txt`, `components/art/attribution.tsx`.
- The look: `screens-c.js` 161–164; `preview/profile.png`.

## Build

### `feedback`, parent `/settings`

`Say pose="clipboard"`: "Go on. I can take it." `ChipRow` Bug `bug`, Idea `idea`, Other `other`; starts on Bug, or on `?topic=`, where any topic from `meta` other than the three shows as a fourth chip with its label ("My account"). `TextField` `lines={6}` `max={4000}`, "What happened, and what did you expect?"; for Idea "What should it do?", for Other "What’s on your mind?".

- Pictures: a row of 100 px squares, each picked one with a `close` "Remove picture 1"; after them `FileBox size="square"` `camera` "Screenshot", gone at 6. `compressImage`, strictly one at a time. One that can't be read: toast "Couldn’t read that picture."
- Under it: "We add your app version so we can find the problem."
- `foot` **Send it**, off until 3 letters, `why` "Tell me what happened first."
- `context`: `2.0 (<first 7 of NEXT_PUBLIC_BUILD_ID, or "local">); Android, Chrome; 390×844; installed; en-GB; <what the browser calls itself>`, cut at 300. The part between the first two semicolons is `deviceWords(ua)`: iPhone, iPad, Android, Windows, Mac, Linux, then Safari, Chrome, Firefox, Edge, Samsung Internet; unknown: "Unknown phone". Admin (F-A10) reads version and device by splitting on `"; "`. Put `makeContext` and `readContext` together in `lib/feedback-context.ts` with a selfcheck; `readContext` gives nulls for old reports.
- Draft: text and topic in `writeMine('reprush_feedback_draft_v1')` 500 ms after typing, dropped when sent. Pictures are not kept. So no unsaved question.
- Failed: stays as it is, with no signal toast "No signal. Your words are kept here, send them later."; else the server's words. Not in the queue: pictures would fill it, and a workout matters more.

Below the button's page end, when there are any: `Group` "What you sent before", from `feedbackApi.mine()`, `ListRow` first line of the text, sub "Bug, yesterday", end "New", "Looking", "Fixed" (new; read and planned; done), `declined`: "Not now". Tap opens a `Sheet` with the whole text and its pictures. This list failing is silent.

### `thanks`

Same page, after sending: `Screen center`, `Rep flex` 320, "Got it. Thanks.", "A real person reads every one.", **Done** → `/settings` with `replace`. Back does the same.

### Help: `lib/help.ts` and two pages

`HELP: { slug; q; words: string; a: string[]; link?: { label; href } }[]`. In the code, so it works offline.

| slug | Question | Answer, one paragraph each | Link |
|---|---|---|---|
| `ranks` | How do ranks work? | "We take your best set of a lift and compare it with people of your size, sex and age. The better it is, the higher the rank." "Each tier has three divisions: I is the start, III is the top. Sets of 1 to 12 reps count best; more than 12 count as 12." | "See the eight ranks" opens D's `rankhelp` sheet |
| `rank-down` | Why did my rank go down? | "Ranks fade when a muscle rests too long. After 30 days without training it, it loses a little every week, and stops at less than half." "Two other reasons: you gained bodyweight, or you deleted the set that earned it. Training the muscle again brings it back." | "Your ranks" → `/ranks` |
| `streak-freeze` | What’s a streak freeze? | "It saves your streak when you miss a day. You earn one for every 7 days in a row, and you can hold two." "One freeze covers one day. Miss two days in a row and the streak ends, freezes or not." | "Your calendar" → `/profile/calendar` |
| `the-bar` | Do I count the bar? | B's `howtolog` words, taken from `lib` if F-B5 exports them, else: "Yes. A 20 kg bar with 10 kg on each side is 40 kg. For dumbbells, log the weight of one." In pounds: "A 45 lb bar with 25 lb on each side is 95 lb." | |
| `offline` | Does it work offline? | "Yes, for lifting. Start a workout, log every set, finish it. It stays on your phone and sends itself when you’re back." "Friends, ranks and leaderboards show what they knew last. Open the app once with signal before the first time." | |
| `friends` | How do I add a friend? | "Find them by username, or show them your code. They have to say yes before you see each other’s workouts." | "Find friends" → `/friends/add` |
| `who-sees` | Who can see my workouts? | "You choose at the end of each workout: only you, your friends, or everyone. Your bodyweight is never shown unless you switch it on for a post." | "Privacy and safety" → `/settings/privacy` |
| `units` | Can I use pounds? | "Yes. Your old workouts convert too, and switching back changes nothing." | "Units" → `/settings/units` |
| `delete-set` | I logged a wrong set | "In a workout: swipe the set away. After it: open it in your history and tap the set." | "Your history" → `/profile/history` |
| `password` | I can’t remember my password | "On the login page, tap “Forgot your password?”. We send a code to your email." | |

Check each answer against the code when you build it (`ranks.service.ts` 43–45, `rules.ts` 9–11) and correct the words, not the code. A link whose page isn't in your copy yet is left out.

- `help`: `SearchField` "Search help"; every typed word must be in question, `words` or answer; the first five without a search, then **More questions** shows all. `ListRow` → `/settings/help/<slug>`. `line` **Ask a person** → `/settings/feedback?topic=other`.
- Nothing found: `EmptyState` `face-shock`, "Never heard of it.", "Ask a person. They’ve heard of everything.", the same button.
- `/settings/help/[slug]`: `BackBar title="Help" parent="/settings/help"`. The question as `h2` in `t-d2`, paragraphs in `t-body`, the link as a `line` button. At the end "Still stuck?" with **Ask a person**. Unknown slug: `notFound()`.

### `about`, parent `/settings`

`Wordmark` 34, "Version 2.0". Card: "What’s new" → `/settings/new`; "Terms" → `/terms`; "Privacy" → `/privacy` (F-A11; until it is in, leave both rows out). `Group` "Credits": "Medal icons", sub "game-icons.net, CC BY 3.0"; "Body map", sub "js-rich-body-highlighter, MIT"; "Lift photos", sub "free-exercise-db, public domain"; "Fonts", sub "Dela Gothic One and Zen Kaku Gothic, OFL"; "Source code", sub "AGPL 3.0". Each → `/settings/about/credits#<name>`, the last one to the public code.

The version: `APP_VERSION = '2.0'` in `lib/version.ts`. `package.json` still says 1.0.0; ask the Director to change it, don't read it.

### Credits, `/settings/about/credits`

One section per credit, `id` per section, plain text and real links (`target="_blank" rel="noreferrer"`):

- **Medal icons.** "By lorc, delapouite and caro-asercion, from game-icons.net, under CC BY 3.0. We changed the colours and cut the background." with links to the site and to the licence. Names from `GLYPH_CREDIT`.
- **Body map.** "The figures are redrawn from js-rich-body-highlighter." Then **the whole MIT text**, all of `/body/LICENSE.txt` as F-D1 ships it, in `t-xs`, `white-space: pre-wrap`, on the page and not behind a tap. Load it at build time: `lib/licences.ts` holds it as a string, copied exactly, and `tools/checks/licences.mjs` compares it with `frontend/public/body/LICENSE.txt` and with the source file. The licence says the notice must be in all copies; a file nobody can find isn't enough.
- **body-muscles**, Apache 2.0: only while `components/art/bodygraph.tsx` exists. Whoever deletes that removes the line.
- **Lift photos and descriptions.** free-exercise-db, public domain. Nothing is owed; we say thanks.
- **Fonts.** Both under the SIL Open Font License 1.1, with a link.
- **Source code.** "RepRush is free software under the AGPL 3.0. You may read it, run it and change it." Link from `SOURCE_URL` in `lib/version.ts`. The repository has to be public for this to hold: **ask the Director for the address**, and don't guess it from `git remote`.

`ATTRIBUTIONS.md` gets the same three missing lines (body map, two fonts). `components/art/attribution.tsx` goes when its last user has.

### "What's new", `/settings/new`, parent `/settings/about`

`lib/whats-new.ts`: `NEWS: { version; date; items: { title; body }[] }[]`, newest first. `Say pose="flex"`: "I’ve been training." Then a `Card` per version. 2.0: "A new look" "Everything is redrawn. Dark or light, your pick." / "Me" "I’m Rep. I keep score." / "Every lift has a rank" "Eight tiers, three divisions each." / "Lift without signal" "The whole workout works offline and sends itself later." / "Your data, your say" "Choose who sees every workout." Only what is in the app the day it ships; F-A6 links here after an update.

### Settings and the old code

`settings/page.tsx`: feedback → `/settings/feedback`; rows Help and About. Delete `FeedbackPanel` from `profile/feedback.tsx`; the admin half stays until F-A10. `/profile?view=feedback` leads to `/settings/feedback`.

## Edge cases

**88–91** only "What you sent before" loads. **92** one report per tap. **93** thanks → Settings, never the form again. **94** drafts. **96** the licence text wraps. **100** pictures have names, the credits are headings.

## Prove it

`node tools/checks/licences.mjs` (exact text) and `node tools/checks/feedback-context.mjs` (iPhone Safari, Android Chrome, Windows Edge, garbage, an old report): both under a second.

`bash tools/check.sh quick && node tools/stack.mjs up <your copy>`, 390 px, Ink and Chalk, as `test@`:

1. Bug, text, two pictures, Send: thanks, Done, Settings. `GET /feedback/mine`: `context` starts with `2.0 (`, two images. Back on the page it is listed as New.
2. Type, reload: still there. Offline, Send: the words stay.
3. Help: "freeze" finds it, "xyzzy" doesn't; every link lands on a page. All of it offline after one visit in a production build.
4. Credits: every external link opens; the MIT text starts "MIT License" and ends "SOFTWARE.".
5. `/settings/feedback?topic=account`: "My account" picked.
6. 320 px, 200% text. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Terms and Privacy (F-A11). Reading reports (F-A10). The update sheet (F-A6).

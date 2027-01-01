# F-C7: building, the explainers, the first medal, hello and the tour

**Needs** F-C4, kit A1, A3, A4, and the body map (F-D1). Beside F-C3, F-C5, F-C6. The tour works on the old tab bar and the new one. Frontend only.

**Goal.** The answers are safely saved, the person knows what ranks and streaks are, and lands on Home knowing where things are. Nobody can get stuck here, also without signal.

**Screens:** `building` `explain` `streakintro` (`?setup=streak`) `firstmedal` (`?setup=medal`) `hello`, all `/welcome?setup=…`; `tour` `/home?tour`.

## Your files

`components/setup/steps/arrival.tsx`, replacing the stand-ins; `components/setup/tour.tsx`; new `app/(tabs)/home/layout.tsx`, so squad D's `home/page.tsx` stays untouched; `lib/api/setup.ts` (one line); `lib/sample/start.ts`.

## Read first

- `lib/use-setup.ts`: `finish`. `lib/setup.ts`: `finishSetup`, `closeSetup`, `setupLater`, `allowed` for status `tour`. `lib/next-path.ts`: `takeNext`.
- `docs/v3/contracts/kit.md`: `Moment`, `Medal`, `Week`, `Progress`, `RepLifting`. `docs/v3/contracts/strength.md` 2 (the streak rule) and 4 (`BodyFit`).
- Look: `docs/brand-anime/round-3/build/screens-a.js` 54–59, `screens-c.js` 35.

## The screens

No arrows and no bar. The phone's Back goes one screen back, as far as `explain`: once saved, the questions are closed.

| Step | Shows | Buttons |
|---|---|---|
| `building` | see below | "Continue", `line` → `explain` |
| `explain` | `BodyFit side="both" height={320}`: chest three times `silver`, front_delt and triceps `bronze`. `Say pose="point"`: "Train a muscle and it fills with colour. Grey ones are where the easy points are." | "Got it" → `streak`; "Skip", top right → `streak` |
| `streak` | `Rep pose="fire" height={300}`, "Keep me lit." in `t-d1`, "Train and the streak grows. Miss a day and a freeze covers it. Every seven days in a row earns you one.", `Week` of seven `none` with today's ring | "Challenge accepted" → `medal` |
| `medal` | `Moment tone="gold"`, `Medal glyph="bolt" color="gold" size={220} label="First Rep"` with `pop()`, "First Rep", "You finished signing up." in weight 900, "Lowest bar we have. You cleared it with style." | "Put it on my profile", `chalk` → `hello` |
| `hello` | `Moment tone="rush"`, `Rep pose="cheer" height={320}` with `land()`, "You’re in, Sam.", "Your first workout is ready when you are." | "Show me" → `/home?tour`, with replace |

Three texts differ from the design because the design's were not true: a missed day does cost a freeze or the streak, whatever was planned; the first workout is not always leg day; and "Step 2 of 3" counted nothing a person can see.

### `building`

`RepLifting height={260}`, "Hold on. Doing maths." and three bars that show what really happens. Each takes at least 600 ms, so it can be read; with less motion they fill at once.

| Bar | Full when |
|---|---|
| Reading your answers | the answers are loaded |
| Working out your strength | `send()` said yes |
| Placing your Bodyrank | `finish()` is done, which also loads the person again |

- Full bars are `done`, the others `rush`. One `role="status"` line says the step, not three moving numbers.
- "Continue" is `disabled` until all three are full. It never moves on alone.
- After `finish`: `cachePref('units', …)` with the unit from the answers, or `usePrefs().set` when `lib/prefs.ts` exists, so the app counts in pounds from the first screen.
- **`finish()` says no**: the bars stop where they are, `Rep pose="face-shock" height={180}`, and in place of the title "Not saved yet.", then `problem`, else "Your answers are safe on this phone. Check your signal and try again." Buttons: "Try again" (`rush`), and "Go to the app for now", `quiet` → `setupLater(user.id)`, then `takeNext() ?? '/home'`. Setup comes back here the next time the app is opened.
- Going online while that shows tries again by itself.
- Opened again when all is saved: `Setup` sends them to `explain`.

### `medal`

`setupApi.firstMedal: () => sample({ ok: true }) // SAMPLE: a medal for finishing setup. No such medal exists on the server`. The button waits for it. When it fails: `toast("Couldn’t save that. Try again.", { bad: true })`, and a `quiet` "Skip" appears → `hello`. One `feel('commit')`; the strong haptic is only for ranks.

### `tour`, `/home?tour`

`app/(tabs)/home/layout.tsx` draws `children` and, in a `<Suspense fallback={null}>`, `<Tour/>`. `Tour` draws only when the address has `tour` **and** `setupStatus(user.id) === 'tour'`; with the address alone it replaces with `/home`. So nobody sees it twice, and it can't be opened by hand.

- A portal on `<body>`, class `kit`, above the tab bar, `role="dialog" aria-modal="true"`, "Quick tour". Dark over everything but one tab, which shines through a rounded hole.
- Finds the tab as the visible `nav a[href="/workout"]` and so on (the first with a width), and measures again on resize, turn and scroll. The bubble takes the tab's own words, so it can't disagree with the bar. From 900 px the tabs are on the side: the same code, the panel to the right of them. **Tab not found: skip that stop**; none found: finish the tour.
- `Say pose="point"` above the tab bar, "1 of 5" and "Skip the tour" in one line under it, then the button.

| Stop | Words |
|---|---|
| `/workout` | Five tabs. This one’s <tab>. It’s where the good stuff happens. |
| `/home` | <tab>. What to do today, and how the week is going. |
| `/ranks` | <tab>. Every lift and every muscle gets one. |
| `/friends` | <tab>. See who trained, and who’s just talking. |
| `/profile` | <tab>. Your medals, routines and settings. |

| Control | Goes to |
|---|---|
| "Next" on 1 to 4 | the next stop |
| "Let’s go" on 5, "Skip the tour", Esc | the end, below |
| The shining tab, or the dark | nothing |
| The phone's Back | the end too: it must not lead back into setup |

**The end**: read `hasplan` first, then `closeSetup(user.id)`, then replace with `takeNext()`, else `/profile/routines/new` when `hasplan` is `yes`, else `/home`. While `app/(tabs)/profile/routines/new/page.tsx` does not exist yet, use `/workout` and say so in your report.

- Focus starts on the button, Tab stays inside, and afterwards it goes to the page's `<h1>`.
- With less motion the hole jumps instead of sliding.

## Edge cases

**28** closed during `explain` to `hello`: starts again at `explain`. Closed during `building`: `building`. **40** Back. **73** the shared link at the very end, also through "Go to the app for now". **91** building without signal. **92** one `finish` at a time. **95** tour at 320 px, on its side, and at 1280 px. **96 99 100**.

## Prove it

`bash tools/check.sh quick && node tools/stack.mjs up <your copy> --build`. In Chrome at 390 px, Ink and Chalk, beside `preview/onboarding.png`:

1. A whole new account, from `/welcome` to Home, with a stopwatch: say how long it took and how many taps.
2. Offline from `equip`: "Not saved yet."; "Go to the app for now": Home, no loop. Close the tab, open `/home`: `building`. Online: it saves by itself; `/auth/me` has everything.
3. Reload on `streak`: `streak`. The phone's Back from `explain` never opens a question.
4. The tour's five stops on the old tab bar; the same on `/kitchen-sink?only=shell&frame=1` if A3 is in. Skip at 2. `/home?tour` again: just Home. Nothing with `setup_v3` is left in localStorage.
5. Signed out, `/routine/DEVPPL`, get started, sign up, all questions: that routine at the end. "Yes, I’ll add mine" without a link: New routine.
6. Pounds chosen: Home and Ranks show pounds.
7. `localStorage['reprush.sample'] = 'fail'` on `medal`: message, and Skip works.
8. 320 by 568, 200% text, less motion, keyboard only. No console errors. Then `node tools/stack.mjs down <your copy> && bash tools/check.sh`.

## Not in this piece

Home itself (F-D2). `/ranks/first` and its reveal (Phase 3). A real medal and "tour done" on the server.

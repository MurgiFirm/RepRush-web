# P1-C5: Setup that saves as you go (web)

> **Parked** (decision 17, frontend first). Replaced by `F-C0` and `F-C4` to `F-C7`. Left for later: reading and writing `/onboarding`, so setup continues on another phone.

**Goal.** Setup in the app saves every answer to the account the moment Next is tapped, and opens at the same question on any phone. The old `/welcome` keeps its look and runs on the new plumbing until Phase 2 replaces its screens.

**Order.** After C2 and C3, and after squad A's `frontend/src/lib/account.ts` is merged (`contracts/accounts.md`). Can be built at the same time as C4. Files shared with C4: none. Squad A also edits `auth-context.tsx`: keep your change there to the lines named below.

## Read first

- `docs/v3/contracts/account.md`: first three sections.
- `frontend/src/app/welcome/page.tsx`: `HeightStep` 380, `WeightStep` 428, `AgeStep` 475, `BuildingStep` 646, `TourStep` 849, and `WelcomePage` 879 to the end, which is the part you rewrite.
- `frontend/src/app/welcome/config.ts`: steps, `birthDateFromAge`, `loadProgress`, `setupInProgress`, the selfcheck. `profile/edit.tsx` imports `AVATARS` from it: keep that export.
- `frontend/src/lib/next-path.ts` (C3) and `frontend/src/lib/auth-context.tsx`.
- `docs/v3/contracts/accounts.md`, "Names": private things on the phone go through `readMine`, `writeMine`, `dropMine`.
- `frontend/src/components/ui/pickers.tsx` 25–66: a picker reports a value only when its index changes.

## Build

### 1. `lib/api/onboarding.ts` (new)

`onboardingApi = { get, save(step, value), finish, tourDone, tooYoung(birthDate) }`. `tooYoung` posts to `/auth/too-young`. Import it by its path; `lib/api/index.ts` is the Director's.

### 2. `lib/setup.ts` (new): rules and queue, no React

- `STEPS`: every step in the contract's order, `meet` to `tour`, with `kind: 'question' | 'moment' | 'after'`, `back` and `pct`:

| Step | back | pct | Step | back | pct |
|---|---|---|---|---|---|
| meet | none | 4 | avatar | age | 42 |
| name | meet | 8 | mind | avatar | 48 |
| exp | name | 12 | limits | mind | 52 |
| goal | exp | 16 | energy | limits | 56 |
| commit | goal | 20 | quote | energy | 60 |
| sex | goal | 24 | hasplan | quote | 66 |
| height | sex | 28 | where | hasplan | 70 |
| weight | height | 32 | equip | where | 76 |
| age | weight | 36 | all others | none | none |

- `frontier(answers)`: first question whose key is missing, else `building`.
- `allowed(step, status, answers)`: open: at or before the frontier. Finished: from `explain` on. Otherwise false.
- `startAt(state)`: open with no saved key: `meet`. Open: the frontier. Finished with `tourDue`: `explain`. Else null. The prefilled Google name is not a saved key, so keep `saved` (keys from the queue and from the server up to its `step`) apart from what is shown.
- The queue: `{ answers, pending: { step, value }[] }` under the name `reprush_setup_v3`, with `readMine` and `writeMine`, which keep it per account and in memory when storage fails. A newer answer replaces a waiting one for the same step, in place. `merge(server, local)`: the server's answers with the waiting ones on top.
- `birthDateFromAge(age, now)` moves here. **Fix:** on 29 February it makes dates that do not exist. Use 28 February when the target year has no 29th. Re-export it from `config.ts`.
- `ageFrom(birthDate, today)`: the same rule as `backend/src/onboarding/age.ts`; name that file in the comment.
- `__selfcheck()` at module load:
  - ids are unique; every `back` points to an earlier step
  - `birthDateFromAge(25, 29 Feb 2028)` is `2003-02-28`, and gives age 25
  - every whole inch 36 to 98 and every whole pound 55 to 660 comes back the same after inch → cm (0.1) → inch and lb → kg (0.01) → lb
  - 177.8 cm and 81.65 kg are untouched after ten unit switches, because switching never writes

### 3. `lib/use-setup.ts` (new)

```ts
useSetup(): {
  phase: 'loading' | 'ready' | 'failed' | 'closed'
  step: Step; pct: number | null; answers: Answers
  unsaved: number; problem: string | null
  save(step, value): void       // keep, queue, go to the next step at once
  next(): void                  // steps with nothing to save
  back: (() => void) | null
  finish(): Promise<boolean>    // sends what waits, then finish. False: show Try again
  tourDone(): Promise<void>     // never blocks leaving
  leave(): Promise<void>
  retry(): void
}
```

- **The step lives in the address**: `/welcome?setup=<step>`. `next` and `save` push. An unknown value, `1`, or a step that is not `allowed` is replaced by `startAt`. That is what makes the phone's own back button go one step back.
- `back`: if this visit pushed the step we are on and the entry before it is the wanted one, `router.back()`; else `router.replace`. Keep the pushed steps in a ref.
- **Saving never blocks.** The screen moves on; the queue sends one at a time, in order. Take `const same = sameAccount()` before a send; when `canSend()` or `same()` is false, stop and keep everything. Send again on the next save, on the `online` event, and every 15 s while something waits.

| Answer | Do |
|---|---|
| ok | Drop it from the queue |
| no answer, 5xx, 429 | Keep it and try later. No message until `building` |
| 401 | Keep it, call `refresh()`. After the same person logs in, the queue goes on |
| `setup_invalid` | Drop it and its answer, go to that step, `problem` is the server's message |
| `too_young` | Same, on `age`, and open the question below |
| `setup_order`, `setup_incomplete` | Load the state again, go to its `step` |
| `setup_closed` | `phase: 'closed'`, then `leave()` |

- Loading: `GET`. Ignore a state whose `userId` is not mine. If it fails and there is a local copy for this user, go on with that. If not: `failed`.
- `leave()`: set sessionStorage `reprush_setup_later` to `'1'` **first**, `dropMine` the local copy unless something still waits, `await refresh()`, then go to: `takeNext()`, else `/workout` when `answers.hasplan === 'yes'`, else `/home`. The flag is what makes a redirect loop impossible when an old cached answer still says `open`. `logout` must clear it.

### 4. `components/auth/setup-gate.tsx` (new), drawn by `AuthProvider`

`SetupGate({ user, loading })` returns null. The app icon opens `/home`, not `/`, so checking only `/` would miss most people. When `owesSetup(user)` and the path is or is under `/home /workout /ranks /friends /profile /dashboard /progress /leaderboard /achievements`, but not `/workout/session /workout/finish /workout/summary`: `router.replace('/welcome?setup=1')`. Shared links (`/u`, `/routine`) stay open. In `auth-context.tsx` draw it beside `children`, passing props, so the two files don't import each other in a circle.

### 5. `app/page.tsx`

Signed out: `/welcome`. Signed in: `landing(user)`. Remove `setupInProgress`.

### 6. `/welcome`

- `config.ts`: rename ids to the contract's: `intro meet`, `experience exp`, `about-you aboutyou`, `mindshare mind`, `limitations limits`, `relate1 quote`, `location where`, `equipment equip`, `bodyrank explain`. Delete `relate2`, `Saved`, `loadProgress`, `saveProgress`, `setupInProgress`, `clearProgress`. `gotlifter` is part of the old avatar screen: skip it.
- Signed out: the splash, then the carousel at `?slide=1` to `4`, pushed, so back works. "Let's go" and "Skip" go to `/sign-up`. Keep `captureReferralCode()`, and the 12 s wait for `ClerkBridge`.
- Signed in with status `none`, or finished with no tour due: `leave()`. Remove localStorage `reprush_onboarding_v2` for anyone signed in.
- Signed in: the page draws `useSetup().step`. Local drafts hold the picker values and start from `answers`, else today's defaults. Next calls `save(step, value)` with the contract's value. "None of these" is `[]`. Skip on `mind` and `energy` saves `null`. `quote` saves nothing.
- Height and weight: stored numbers stay cm and kg, changed only by moving the picker. Give each picker `key={unit}`, so a switch cannot report a leftover scroll position. Ranges: 90–250 cm, 36–98 in, 25–300 kg, 55–660 lb. One unit choice, `units`, for both; the weight screen opens in what was picked for height.
- Age: the wheel goes from 5 to 100. Under 13, Next opens a question instead of saving: "You're {n}?" / "RepRush is for people aged 13 and up." / "I picked the wrong age" (closes) / "Yes, I'm {n}". Yes: `tooYoung`, `leaveAccount(true)`, `logout()` (it also ends the Clerk session, or the bridge would sign them up again at once), then a page with one line: "Come back when you're 13. We've deleted your sign-up." and a button "OK" to `/welcome`. If the call fails: "That didn't work. Check your signal and try again.", still signed in, still on `age`.
- `building`: runs `finish()` once beside the three bars, then `await refresh()`: `hello` greets by `user.name`, and the units live in the cached user. False: `problem`, or "Your answers are safe on this phone. They'll save when you're back online.", with "Try again" and, below it, "Go to the app for now" (`leave()`; the queue stays and setup comes back next time the app opens). Nobody can be stuck here.
- Offline line at the top while `unsaved > 0` and the browser is offline: "No signal. Your answers are kept."
- `failed`: "Couldn't open setup", "Try again", "Go to the app for now".
- After `building`: `explain`, `streak`, `medal`, `hello`, `tour`, then `tourDone()` and `leave()`.

## Edge cases

- **28** the server's step. **40** the address and `back`. **37** the question. **38** 29 February. **39** `key={unit}` and the round trips.
- **44** `readMine` gives each account its own copy, and a state with another `userId` is ignored. **91** goes on without signal. **92** one `save` per tap: ignore a second call for the same step while moving.
- **Existing users**: no `setup`, or `none`, is never sent here. Someone half way through the *old* setup when the update arrives goes Home; squad D's case 45 asks them for sex and bodyweight.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up c --build
```

In Chrome at 390 px, on `http://localhost:4130`:

1. Sign up, answer to `weight`, close the tab. Log in from a private window: it opens at `age`, and back shows every answer.
2. The browser's back button from `goal`: `exp`, `name`, `meet`, each with its answer. Forward works. Typing `?setup=equip` early goes to the current question.
3. DevTools offline at `limits`: go on to `building`. It says the answers are safe. Go online, Try again: finished. `node tools/checks/setup.mjs` still passes.
4. Offline at `building`, "Go to the app for now": Home, no loop. Close the tab, open `/home`: setup is back at `building`.
5. Height 5′ 10″, switch units ten times, Next, back: still 5′ 10″, and `/auth/me` says 177.8.
6. Age 12: the question. Wrong age: back on the wheel. Again, Yes: the page; the email can sign up again.
7. Signed out, open `/routine/DEVPPL`, get started, sign up, finish: you land on the routine. With "Yes, I have a routine" and no shared link: `/workout`.
8. Reload during `streak`: it goes on, at `explain` or later. After the tour, `/welcome` goes Home, in the private window too.
9. Log in as `test@`, `maya@` and `admin@`: never sent to setup, also with `localStorage.reprush_onboarding_v2` set by hand to `{"step":5,"answers":{}}`.

No console errors. Then `node tools/stack.mjs down c && bash tools/check.sh`.

## Not in this piece

New screens and Rep's lines (Phase 2). Another way through "Hold to commit" (41, Phase 2, needs the new screen). The tour on the real Home. "Average of both" as a visible choice: Phase 2, after squad D's blended standard. `/ranks/first` (Phase 3).

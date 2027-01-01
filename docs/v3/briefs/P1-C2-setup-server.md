# P1-C2: Setup saved on the server

> **Parked** (decision 17, frontend first). All of it.

**Goal.** Each setup answer is checked and stored as it is given, so a person can stop and go on from another phone. Only accounts made by sign-up or a first-time invite owe setup; every other account is left alone.

**Order.** After C1. Can be built at the same time as C3, which touches only the web app. Needs `setup-progress.entity.ts` in place.

## Read first

- `docs/v3/contracts/account.md`: first three sections. Shapes, ranges and codes are law.
- `docs/v3/contracts/entities-c.md`: what "no row" means.
- `backend/src/profile/profile.service.ts` 519–578 and the constants near 1175–1210: how the old setup page saves today, and the allow-lists. It stays untouched and keeps working.
- `backend/src/body-weight/body-weight.service.ts` 13–25: `log`, the bodyweight path (squad D's).
- `backend/src/users/users.service.ts` 120–125 `updateProfile`, 162–196 `deleteUser`.
- `backend/src/auth/auth.service.ts` after C1.

## Build

### 1. `onboarding/age.ts` (new, pure)

`MIN_AGE = 13`, `MAX_AGE = 100`. `ageOn(birthDate, today)`: both `YYYY-MM-DD`; null unless `birthDate` is a real calendar date (build it in UTC and compare the parts back) and not after `today`. Years apart, minus one while today's `MM-DD` is before the birthday's; comparing text does this. `latestToday(now)`: the date at UTC+14. Use it for the age limit, so nobody who is 13 where they live is refused.

Selfcheck: born 2012-02-29 is 12 on 2025-02-28 and 13 on 2025-03-01; 2011-02-29, 2010-13-01, 2010-04-31, `''` and a number give null; a birthday today counts.

### 2. `onboarding/steps.ts` (new, pure)

- `QUESTIONS`: `name exp goal commit sex height weight age avatar mind limits energy hasplan where equip`, in this order. `SKIPPABLE`: `mind energy`.
- `readAnswer(step, value, today): { ok: true; value } | { ok: false; code: 'setup_invalid' | 'too_young'; message }`. Ranges and lists from the contract. Round `cm` to 0.1 and `kg` to 0.01. Return a fresh object with only the known keys. Lists: refuse when any entry is unknown (do not drop it quietly), remove repeats. `null` is allowed only for skippable steps.
- `nextQuestion(answers): Question | 'building'`: the first question whose key is not in `answers`. Use `in`, because a skipped one is `null`.

Messages: name "Type a name of up to 60 letters."; height "Pick a height between 90 and 260 cm."; weight "Pick a weight between 25 and 400 kg."; age "Pick a real date."; equip "Pick at least one."; everything else "Pick one of the options."; too young "RepRush is for people aged 13 and up."

Selfcheck: every step takes one good value and refuses `undefined`, a number and `{}`; `average` is fine, `other` is not; 89.9 cm, 400.1 kg and `NaN` are refused; `[]` is fine for limits, not for equip; `null` passes for `mind`, not for `goal`; age 12 gives `too_young`; `nextQuestion({})` is `name`, and with everything answered `building`.

### 3. `onboarding/onboarding.service.ts`, controller, module

Repositories: `SetupProgress` through TypeORM; users through `UsersService`; weight through `BodyWeightService`. Import their modules.

- `open(userId)`: insert a row if there is none; ignore the unique clash. Never throws: log a warning. An account without setup beats a failed sign-up.
- `status(userId): 'none' | 'open' | 'finished'`, from `load(userId)`.
- `load(userId)`: row and user, with this repair. **If the row is unfinished, has no answers, and the user already has both `sex` and `weightKg`, set `finishedAt` and `tourDoneAt` now.** Only the old setup page can cause that: it saves through `PATCH /profile` and never calls finish. Without the repair, everyone who signs up on an old cached page, or before C5 merges, would be asked everything twice. Say so in the comment.
- `state(userId): SetupState`. For an open row add `answers.name` from `users.name` when it is not answered yet and is not `DEFAULT_NAME`, so a Google name is prefilled. That does not count as answered.
- `save(userId, step, value)`: unknown step: 404. Not open: `setup_closed`. A step after `nextQuestion`: `setup_order`. Then `readAnswer`. Write the profile first and the row second: a crash between them only means the question is asked again.
  - `name`: `users.name`, and, only while the username matches `/^lifter\d{5}$/`, a new one from `freeHandle(name)`.
  - `height`, `weight`: also set `units` inside `users.preferences`; read the JSON safely, keep its other keys.
  - `weight`: `bodyWeight.log(userId, kg)`. Then read the user, and only if `weightKg` differs, set it. Comment: "Squad D's `log` sets this itself once RR-005 lands; this line then does nothing."
  - `limits`, `equip`: `JSON.stringify`, as `profile.service.ts` does. `mind`, `energy`, `commit`, `hasplan`: row only.
- `finish(userId)`: finished: return the state. None: `setup_closed`. A question missing: `setup_incomplete` with `step`. Else set `finishedAt`, keep only `hasplan` in `answers`.
- `tourDone(userId)`: set `tourDoneAt` if null. No row: just return the state.
- `tourDue` = finished and `tourDoneAt` null.

Controller `@Controller('onboarding')` with `JwtAuthGuard`; `@Body() body: { value?: unknown }`. Run both selfchecks in `onModuleInit`. Errors use the same body shape as C1. Move C1's `fail` to `auth/fail.ts` and share it.

`GET /users/onboarding` is v1's profile checklist: a different thing. Leave it, and say so in the header.

### 4. Wire it into `auth/`

- `AuthModule` imports `OnboardingModule`. `OnboardingModule` must not import `AuthModule`.
- `register`: `open` after the account exists, before the answer.
- `activateAccount`, and the "never activated" branch of `loginWithClerk`: `open` only when `sex` and `weightKg` are both null.
- One private `present(user)`: today's `sanitize` plus `setup: await onboarding.status(user.id)`. Use it in `login`, `register`, `loginWithClerk`, `activateAccount`, `me`.
- `POST /auth/too-young { birthDate }`, logged in. Not open: `setup_closed`. Not a real date, or 13 and over: `setup_invalid`. Else `clerk.removeUser` when linked (go on if it fails), `usersService.deleteUser`, clear the `reprush_token` cookie, `{ ok: true }`. The account has to go because sign-up now comes before the age question, and the rule is that nothing is stored.

## Edge cases

- **28** `state` depends on the server only. **37** `too_young` writes nothing, then `too-young` removes the account. **38** `ageOn`. **39** rounding happens once, on save; saving the same value again gives the same value.
- **40** (server half) earlier answers can be saved again and `step` does not move back. **46** `average` is stored.
- **19-style double taps**: finish, tour-done and every save can be repeated.
- **Never lock out**: seeded and old accounts are `none`; no endpoint changes them.

## Prove it

`tools/checks/setup.mjs [port]`, one new account per run, deleted at the end by the admin:

1. `test@reprush.test`: `/auth/me` says `setup: 'none'`; `PUT /onboarding/name` gives 409 `setup_closed` and the name is unchanged; `too-young` gives 409 and the account still logs in.
2. New account: `open`, step `name`. `PUT goal` gives 409 `setup_order`. Name "ইশিতা" is stored whole, username still `lifter…`; a second account named "Zara Quill" gets `zaraquill` or that with digits.
3. Save up to `weight`, log in again for a second token, `GET`: step `age`, all answers there. Save `exp` again: step still `age`.
4. Weight 81.65: `/auth/me` shows `weightKg` 81.65, `/body-weight/history` has one entry, still one after saving again.
5. Age 12: 422, `birthDate` still null. Finish now: 409 `setup_incomplete`, step `age`.
6. The rest, with `mind: null`. Finish twice: the same body. `/auth/me` says `finished`; `tourDue` true, false after `tour-done`.
7. Old page: new account, `PATCH /profile { sex, weightKg }`: status `finished`.
8. New account, `too-young` with a 12-year-old's date: ok, its token now gives 401, and the email can sign up again.

```bash
node tools/stack.mjs up c --build && node tools/checks/setup.mjs && node tools/checks/front-door.mjs
node tools/stack.mjs down c && bash tools/check.sh
```

Then open `/sign-up` in the browser, go through the **old** setup to Home and reload: you stay on Home.

## Not in this piece

Any screen. Blended strength numbers and the single bodyweight path (squad D). Paying out the first medal (squad E). `PATCH /profile`.

# Contract: account and setup

Who an account is and whether it is set up. What is kept on the phone, and for whom, is squad A's `accounts.md`.

Written by squad C, pieces P1-C1 to C5. Error bodies are always `{ statusCode, code, message }`. `message` is ready to show; branch on `code`, never on the words.

## Today: frontend first (decision 17)

The rest of this file is the target. The server parts are parked, so until they land this is what is true. Checked by running v3's own backend.

| Thing | Today |
|---|---|
| Is setup owed? | Kept on the phone: `setupStatus(user.id)` in `lib/setup.ts`. Set only by sign-up and an invite, so no older account is ever asked. `user.setup` does not exist yet |
| Answers | On the phone at every Next, then `PATCH /profile`, which already takes all of them. Bodyweight also goes through `queueBodyWeight`. Resumes on the **same** phone; on another one the person goes Home |
| `sex: 'average'` | The server answers 200 and drops it. The account is scored as male until D's part lands |
| `mind`, `energy`, `commit`, `hasplan` | Phone only, gone after the tour. Nothing reads the first two yet |
| Name | Sign-up needs one, so it sends `Lifter`. The username comes from that ("lifter", "lifter2"); the name question does not change it. Edit profile does. 40 letters, not 60 |
| Errors | No `code`. 409 on register is "email taken", 401 on login is "wrong", 400 on activate is any bad invite. Read them with `errorCode() ?? status` from `@/lib/api/errors` |
| Google, email code, reset code | Real in `clerk-door`, which cannot run here. Locally the sample door plays them: `424242` right, `000000` ran out, `111111` used |
| `SAMPLE:` calls | `authApi.invite`, `setupApi.tooYoung`, `setupApi.firstMedal` |

**Ready to copy, checks pass:** `contracts/code/setup.ts`, `next-path.ts` (both to `frontend/src/lib/`), `setup-rules.mjs` (to `tools/checks/`).

```ts
// lib/next-path.ts   Readers: C, E
safeNext(raw): string | null      rememberNext(raw): void      takeNext(): string | null     // once
joinHref(path, door?: 'sign-up' | 'login'): string             landing(user): string         // where a login lands
// lib/setup.ts       Reader: C
setupStatus(id): 'open' | 'tour' | null      setupHref(id): string | null      openSetup(id)      closeSetup(id)
```

`setup.ts` uses its own storage calls instead of `readMine`, because it runs before the new token is stored. Its key is spelled like `accountKey`, so a log out clears the answers. The list of ids that owe setup stays, and the answers come back from the profile.

**When the server part lands:** `lib/api/setup.ts` calls `/onboarding`, `setupStatus` reads `user.setup`, and no screen changes. `GET /auth/invite/:token` then also returns `from?: string`, the name of who invited them.

## Is this account set up?

`user.setup: 'none' | 'open' | 'finished'` is on every user object from `/auth/me`, `login`, `register`, `clerk`, `activate`. A missing value counts as `'none'`.

- `none`: every account from before v3. **Never** sent to setup, whatever is blank. Missing sex or bodyweight is squad D's case 45.
- `open`: made by sign-up or a first-time invite, and not finished. Only these are led to `/welcome`.
- Setup endpoints refuse `none` and `finished`, so they cannot overwrite an existing account.

## Setup endpoints (all need a login)

```ts
GET  /onboarding                      → SetupState
PUT  /onboarding/:step { value }      → SetupState     // one question, safe to repeat
POST /onboarding/finish               → SetupState     // safe to repeat
POST /onboarding/tour-done            → SetupState     // safe to repeat
POST /auth/too-young { birthDate }    → { ok: true }   // deletes this account; only while open and under 13

type SetupState = {
  userId: number                      // ignore the answer if it is not yours: the service worker caches GETs by URL
  status: 'none' | 'open' | 'finished'
  step: Question | 'building' | null  // first question without an answer; null unless open
  answers: Answers                    // after finish only `hasplan` is left
  tourDue: boolean
}
```

| Error | When |
|---|---|
| 400 `setup_invalid` + `step` | Value not allowed. Nothing written |
| 409 `setup_order` + `step` | A question before this one has no answer |
| 409 `setup_incomplete` + `step` | Finish with a question missing |
| 409 `setup_closed` | Status is `none` or `finished` |
| 422 `too_young` + `minAge` | Under 13. Nothing written |

## Steps, in order

| Id | Value | Skip | Written to |
|---|---|---|---|
| `meet` | none | | |
| `name` | 1 to 60 characters, any script | no | `users.name`, and a username made from it |
| `exp` | `never beginner intermediate advanced` | no | `users.experience` |
| `goal` | `muscle strength fat_loss health athletic` | no | `users.goal` |
| `commit` | `true` | no | setup only |
| `sex` | `male female average` | no | `users.sex` |
| `height` | `{ cm: 90–260, units: 'metric' \| 'imperial' }` | no | `users.heightCm` (0.1), `preferences.units` |
| `weight` | `{ kg: 25–400, units }` | no | bodyweight log (0.01), `preferences.units` (last one wins) |
| `age` | `{ birthDate: 'YYYY-MM-DD' }`, real date, 13 to 100 | no | `users.birthDate` |
| `aboutyou` | none | | |
| `avatar` | `dev nia leo mara omar yuki`, and the old `idle flex cheer fire sleep sad` | no | `users.avatarId` |
| `gotlifter` | none | | |
| `mind` | `constantly often sometimes rarely` | yes | setup only |
| `limits` | `[]` for "Nothing", or any of `back knees shoulders wrists` | no | `users.limitations` |
| `energy` | `empty low ok high` | yes | setup only |
| `quote`, `systems`, `path` | none | | |
| `hasplan` | `yes no` | no | setup only; `yes` opens routines after setup |
| `where` | `big_gym small_gym home outdoors travelling` | no | `users.trainingLocation` |
| `equip` | 1 or more of `barbell dumbbell cable machine bodyweight kettlebell band plate` | no | `users.equipment` |
| `building` | calls finish | | |
| `explain`, `streak`, `medal`, `hello`, `tour` | none; shown once, right after finish | | `tourDoneAt` |

Skipping sends `{ value: null }`. Changing `where` never touches a saved `equip`; the screen offers the preset again.

## Signing up and in

```ts
POST /auth/register { email, password, referralCode? } | { clerkToken, name?, referralCode? } → { token, user }
POST /auth/login { email, password }      → { token, user }
POST /auth/clerk { token }                → { token, user, needsSignup: false } | { needsSignup: true, email, name }
GET  /auth/invite/:token                  → { state: 'open', email, name } | { state: 'expired' | 'used' | 'unknown' }
POST /auth/activate { token, newPassword } → { token, user }
GET  /auth/username?name=                 → { ok: true } | { ok: false, reason, message, suggestion }   // login needed
  reason: 'short' | 'long' | 'letters' | 'reserved' | 'rude' | 'taken'
GET  /auth/providers                      → { password: true, clerk: boolean, standin: boolean }
```

| Code | Status | Meaning |
|---|---|---|
| `bad_login` | 401 | Wrong password **or** no such email. Same words, same time |
| `not_activated` | 401 | Right password, invite never opened |
| `slow_down` + `retryAfter` seconds | 429 | 5 wrong tries for this email from this address. Never locks the owner out elsewhere |
| `email_taken` | 409 | Offer Log in with the email carried over |
| `email_invalid`, `password_short`, `password_long` | 400 | 8 to 128 characters |
| `password_wrong` | 400 | Change password, old one is wrong |
| `use_provider` | 403 | Password sign-up is closed while Clerk is on |
| `linked_elsewhere` | 409 | Email belongs to another Google or Facebook identity |
| `invite_expired`, `invite_used`, `invite_unknown` | 400 | See `state` |

"Signed in as someone else" is worked out by the page: `user && user.email !== invite.email`.

## Helpers others may import

```ts
// backend/src/auth/names.ts, pure. Readers: C, E (profile.update, boot backfill)
cleanName(raw: unknown): string | null
checkUsername(raw: unknown): { ok: true; username: string } | { ok: false; reason; message: string }
freeHandle(wanted: string, isTaken: (u: string) => Promise<boolean>): Promise<string>
USERNAME_RE
// backend/src/onboarding/age.ts, pure. Readers: C, D (rank age)
ageOn(birthDate: string, today: string): number | null        // born 29 February: older on 1 March
// backend/src/auth/clerk.service.ts. Readers: C, A (account deletion, case 84)
removeUser(clerkUserId: string): Promise<boolean>             // false when Clerk could not be reached; never throws

// frontend/src/lib/next-path.ts. Readers: C, E (public profile, shared routine)
safeNext(raw): string | null                                  // same-site paths only
joinHref(path: string, door?: 'sign-up' | 'login'): string    // '/sign-up?next=…'
rememberNext(raw): void; takeNext(): string | null            // kept 24 h, survives Google and setup
landing(user): string                                         // the only place that decides where a login lands
// frontend/src/lib/use-setup.ts: useSetup(). Reader: C's Phase 2 screens
```

E's checks must let an **unchanged** username through, so nobody with an old reserved name is stuck.

## Agreed values with other squads

- **D, sex:** stored value is `'average'`. Until the blended standard lands it scores as male, and corrects itself then, because ranks are worked out on read.
- **D, bodyweight:** setup calls `BodyWeightService.log(userId, kg)`, today's name and signature. Please keep it and make it update `users.weightKg`. Until it does, setup copies the value itself, and only when the two differ.
- **A, invites:** mail may link to `/invite/<token>` from Phase 2. `/login?token=` keeps working for good.
- If `contracts/strength.md` says otherwise on the first two, it wins.

## Local stand-in

On only when `NODE_ENV` is exactly `development`, `AUTH_STANDIN=1` and there is no Clerk key; the web side also needs `NEXT_PUBLIC_AUTH_STANDIN=1`. Codes: `424242` right, `000000` expired, `111111` used, anything else wrong. Never call `/auth/standin/*` from a screen: use `useAuthDoor()` in `components/auth/door`.

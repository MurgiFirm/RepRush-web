# P1-C1: The front door (server)

> **Parked** (decision 17, frontend first). All of it.

**Goal.** Sign-up, log in and invites give clear answers that never reveal whether an email has an account, and slow down guessing. Names in any script work, and nobody gets a reserved or rude username.

**Order.** First. Needs `users.inviteSentAt` from `contracts/entities-c.md`. Nothing in the web app has to change: old screens show `message`, which stays.

## Read first

- `docs/v3/contracts/account.md`: "Signing up and in" and "Helpers". The codes there are law.
- `backend/src/auth/auth.service.ts`, whole file. `login` 81, `register` 98, `loginWithClerk` 196, `activateAccount` 235, `changePassword` 250.
- `backend/src/auth/clerk.service.ts` 50–103: `identify`. `backend/src/auth/jwt.strategy.ts`, whole file.
- `backend/src/users/users.service.ts` 39–115: lookups, `createUser`, `createOrRefreshInvite`, `activate`.
- `backend/src/social/social.service.ts` 90–100 and 154–162: today's username rules. Don't edit; squad E moves to yours later.

What is wrong today, checked by reading and running: an unknown email answers at once while a known one takes about 300 ms of bcrypt; a missing password gives 500 for a known email and 401 for an unknown one; there is no limit on tries; `activate` and `change-password` accept any length; the username is made from the email address, so it publishes part of it.

## Build

### 1. `auth/names.ts` (new, pure)

- `USERNAME_RE = /^[a-z0-9_]{3,20}$/`.
- `cleanName(raw)`: string only. NFC. Remove control characters, U+200B, U+FEFF, U+202A–202E and U+2066–2069. **Keep U+200C and U+200D**: Bangla, Persian and joined emoji need them. Turn runs of white space into one space, trim. Return null when empty, when nothing is left but joiners, or above 60 code points (`Array.from(s).length`). Never cut a name.
- `checkUsername(raw)`: trim, lower-case, drop one leading `@`. Checks in this order:

| Reason | Message |
|---|---|
| `short` | "Use at least 3 characters." |
| `long` | "Use 20 characters at most." |
| `letters` | "Use a to z, 0 to 9 and _ only." |
| `reserved` | "That one is reserved." |
| `rude` | "Let's pick another one." |

- Reserved: strip `_` and digits from both ends, then exact match with `admin administrator root system support help reprush rep mod moderator staff team official security owner api null undefined me you everyone deleted lifter settings about login signup`. Also anything that contains `reprush`.
- Rude: keep both lists in ROT13 in the file, with a comment saying why (they stay out of search results). Decode once at load. Fold `0→o 1→i 3→e 4→a 5→s 7→t` before comparing.
  - Anywhere in the name: `avttre avttn snttbg juber fyhg uvgyre qvpxurnq zbgures nffubyr oybjwbo chffl ovgpu shpx`
  - Only as a whole word, after splitting on `_` and stripping digits from both ends (strip **before** folding): `fuvg phag encvfg jnax nff nefr pbpx phz gvg gvgf encr cbea anmv fcvp xvxr puvax cnxv pbba snt genaal ergneq nany cravf intvan qvyqb frk`
  - `// ponytail: a short list, not a filter. "s_h_i_t" passes; reports to Admin are the backstop.`
- `freeHandle(wanted, isTaken)`: NFKD, drop accents, lower-case, keep `[a-z0-9_]`, first 20. If `checkUsername` refuses it, the base is `lifter` plus 5 random digits. Try the base, then the base with 2 to 9, then the base cut to 15 plus 5 random digits, 20 times. Then throw. Every candidate except `lifter#####` goes through `checkUsername`.
- `DEFAULT_NAME = 'Lifter'`.
- `__selfcheck()`: "ইশিতা", "محمد", "J", "👩‍👩‍👧" and 60 letters survive unchanged; 61 letters, spaces and "\u202E" give null. `ishita`, `therapist_1`, `nazim`, `hancock`, `cocky` and `assassin` pass. `admin`, `admin_1`, `xreprushx`, the decoded `shpx`, and `fuvg` written with a 1 for its i are refused. `freeHandle('ইশিতা')` starts with `lifter`; `freeHandle('José')` is `jose`, and `jose2` when `jose` is taken.

### 2. `auth/throttle.ts` (new, pure, takes `now` as an argument)

`class Throttle { constructor(free: number, baseMs: number); take(key, now): number; clear(key) }`

`take` counts this try **before** the password is compared, so parallel tries cannot slip through. It returns 0 when allowed, or the milliseconds left. A refused try does not count and does not lengthen the wait. After try number `free` the wait is `baseMs`, doubling with each allowed try after that, 15 minutes at most. An entry is forgotten 15 minutes after its wait ends. Above 10,000 entries drop the oldest.

`// ponytail: in memory, so a restart forgets it. One process serves this app; move it to a table if there are ever two.`

`clientAddress(req)`: header `cf-connecting-ip`, else `x-real-ip`, else `req.ip`. The first is the only true one on the Pi, because the tunnel reaches nginx from localhost.

Selfcheck with a fake clock: five free tries, the sixth refused with 30 s left; at 31 s one try is allowed, and the next is refused for 60 s; `clear` resets; another address is not affected.

### 3. `auth/invite.ts` (new, pure)

`INVITE_DAYS = 14`; `inviteState(user | null, now): 'open' | 'expired' | 'used' | 'unknown'`. No user: unknown. `isActivated`: used. `inviteSentAt` older than 14 days: expired. Null `inviteSentAt`: open. Selfcheck all of them, and 14 days minus and plus one minute.

### 4. `auth.service.ts` and `auth.controller.ts`

- A small `fail(status, code, message, extra?)` that throws `HttpException({ statusCode, code, message, ...extra }, status)`. Use it for every error in this file.
- **login(email, password, address)**. Make both strings with `typeof x === 'string' ? x : ''`. Take from two throttles: `Throttle(5, 30_000)` on `email|address` and `Throttle(50, 30_000)` on `address`. If either refuses: 429 `slow_down`, "Too many tries. Wait 30 seconds, or reset your password." with the real wait, in minutes above 90 s, and `retryAfter`. Always run `bcrypt.compare`, against a dummy hash (cost 12, made once in `onModuleInit`) when there is no such user. Wrong: 401 `bad_login`, "That email and password don't match. Try again, or reset your password." Right but not activated: 401 `not_activated`, "Open the link in your invite email first." On success clear the `email|address` key only. **No length rule at log in**: old passwords must keep working.
- **register**. If `clerk.enabled` and no `clerkToken`: 403 `use_provider`, "Sign up with Google, Facebook or an email code." Reason for the comment: without it, anyone could claim your email with a password, and your later Google sign-in would join *their* account. Email over 254 characters or not matching `EMAIL_RE`: `email_invalid`, "That email doesn't look right." Password: 8 to 128, `password_short` "Use at least 8 characters.", `password_long` "Use 128 characters at most." Email known: 409 `email_taken`, "That email already has an account. Log in instead." After 10 of those from one address in the window, `slow_down` (its own `Throttle(10, 30_000)`, taken only when the answer would be `email_taken`, so real sign-ups never wait).
- Name: `cleanName(dto.name) ?? cleanName(identity?.name) ?? DEFAULT_NAME`. A missing name is no longer an error. Remove `username` from `RegisterDto` (nothing sends it). The username is always `freeHandle('')`, so `lifter48213`; the name step gives the real one.
- In `clerk.service.ts` `identify`: name is first plus last name, else `''`. Drop the username and email fallbacks. Add `removeUser` as in the contract: `client.users.deleteUser` in try/catch, log and return false on failure, false when Clerk is off.
- **activateAccount**: `inviteState`, then `invite_unknown` "This invite link isn't valid. Copy all of it, or ask for a new one." / `invite_used` "This invite was already used. Log in with your email and password." / `invite_expired` "This invite ran out after 14 days. Ask for a new one." Same password rule. Save with one `updateProfile(id, { passwordHash, isActivated: true })` and stop calling `usersService.activate`, which wipes the token: keeping it is how "used" is told from "unknown". An activated account can never use it again. Load the user again before answering.
- `GET /auth/invite/:token`, public. Email and name only when open.
- `GET /auth/username?name=`, `JwtAuthGuard`. Your own current username is always ok. Taken: message "Someone has that one.", suggestion `freeHandle(asked)`. Any other refusal: suggestion `freeHandle(user.name)`.
- **changePassword**: same string check and password rule. Throttle on `pw|userId`. Wrong old one: 400 `password_wrong`, "That isn't your current password."
- The two other Clerk errors get their codes: `linked_elsewhere`, and `email_unverified` in `clerk.service.ts`.

### 5. `jwt.strategy.ts`

Refuse a token issued more than 60 s before the account's `createdAt`. Ids can be handed out again after a deletion (`users.service.ts` says so), so an old token could open a stranger's account. Put the rule in an exported pure function with a selfcheck. A missing `iat` or `createdAt` is allowed.

### 6. `users.service.ts`: two lines

Add `inviteSentAt: new Date()` where `createUser` and `createOrRefreshInvite` set `inviteToken`. This is squad A's file: do it only if the Director has approved the Ask in `entities-c.md`. If not, leave the file alone and say so.

Call all four selfchecks from `AuthService.onModuleInit`.

## Edge cases

- **29** `email_taken`. **32** throttle, one message, dummy hash. **34** three states. **35** `cleanName`. **36** `checkUsername` and the suggestion.
- **Existing users**: no length rule at log in; old invites never run out; a wait applies to one address only, so nobody else can lock you out; old reserved usernames keep working.

## Prove it

Write `tools/checks/front-door.mjs [port]` (default 4131). Use a random email and a random `cf-connecting-ip` per run. It checks:

1. Seeded `test@reprush.test` logs in; `/auth/me` answers 200 with the token.
2. Wrong password for a known and an unknown email: the same body and status. Median time of 4 each (new address each time) within 40%.
3. `{ email }` with no password: 401 for both.
4. Five wrong tries, then 429 with `retryAfter` 28 to 30, also with the **right** password; the right password from another address works.
5. Register without a name: 201, name `Lifter`, username `/^lifter\d{5}$/`. Again: 409 `email_taken`. Seven letters: `password_short`.
6. Username: `admin`, `ab`, `হাই`, a taken one and a free one; every suggestion is itself accepted.
7. Admin invites a random address. Read the token from `tools/robot/out/backend.log` (line `INVITATION (dev)`). Invite is open, activate works, invite is used, activating again gives `invite_used`. A made-up token is unknown.
8. Delete both test accounts through `DELETE /admin/users/:id`.

```bash
node tools/stack.mjs up c --build && node tools/checks/front-door.mjs
bash tools/check.sh quick
node tools/stack.mjs down c && bash tools/check.sh
```

## Not in this piece

Any screen. Setup (C2). The stand-in (C4). Squad E's own use of `names.ts`. Email verification with Clerk off.

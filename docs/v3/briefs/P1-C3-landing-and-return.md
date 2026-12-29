# P1-C3: Where a login lands (web)

> **Parked** (decision 17, frontend first). Its web part moved to `F-C0`, `F-C2` and `F-C3`. Left for later: the invite states and error codes from the server.

**Goal.** One function decides where people go after signing up, logging in, or opening an invite, and a shared link brings them back to it afterwards. An address in the link can never send anyone to another website.

**Order.** After C1. Can be built at the same time as C2: this piece touches only `frontend/`. It works before C2 lands, because a missing `user.setup` counts as "nothing owed".

## Read first

- `docs/v3/contracts/account.md`: codes, invite states, `next-path.ts` in "Helpers".
- `frontend/src/app/login/page.tsx`: `useLanding` 66 (**uses `?next=` unchecked today, so `/login?next=https://evil.example` leaves the app after a login**), `ClerkSignIn` 72, `PasswordOnly` 290, `Activate` 346.
- `frontend/src/app/sign-up/page.tsx`: `ClerkSignUp` 87, `PasswordSignUp` 308 (sends the email's first half as the name).
- `frontend/src/components/auth/clerk-gate.tsx` 48–112: the exchange. `frontend/src/app/sso-callback/page.tsx`.
- `frontend/src/app/routine/[code]/page.tsx` 50–55: a page that already sends people to `/login?next=…`. Not yours to edit.
- `frontend/src/lib/referral.ts`: the storage style to copy.

## Build

### 1. `lib/next-path.ts` (new)

- `safeNext(raw: string | null | undefined): string | null`. Refuse: not a string, over 512 characters, not starting with exactly one `/`, any `\`, any control character or white space. Then `new URL(raw, 'https://same.invalid')` must keep that origin. Refuse these paths and anything under them: `/login /sign-in /sign-up /sso-callback /welcome /invite /onboarding /api`, and `/` itself. Return `pathname + search + hash` from the parsed URL. Also run the checks on the once-decoded path, so `/%5Cevil.example` and `/%2F%2Fevil.example` are refused. A bad `%` sequence is refused.
- `rememberNext(raw)`: when `safeNext` accepts it, store `{ path, at }` in localStorage as `reprush_next`. Otherwise do nothing, and don't clear an older one.
- This one is per phone, not per account (`contracts/accounts.md`): it has to exist before anyone is logged in, and it only holds a link.
- `takeNext()`: read, remove, check the age (24 h) and `safeNext` again. Wrap storage in try/catch, with a module variable as the fallback for private mode.
- `joinHref(path, door = 'sign-up')`: `/${door}?next=` plus the encoded path; without `next` when `safeNext` refuses it.
- `owesSetup(user)`: `user?.setup === 'open'` and sessionStorage `reprush_setup_later` is not `'1'`.
- `landing(user)`: 1. `owesSetup`: `/welcome?setup=1`, leaving the remembered path in place for after setup. 2. `takeNext()`. 3. `/admin` for an admin. 4. `/home`. An admin who opened a shared link gets the link, as today.
- `carryEmail(email)` and `takeEmail()`: sessionStorage `reprush_email`, read once. Comment: an email in the address bar ends up in logs and history.
- `__selfcheck()`, run at module load like `welcome/config.ts` does. Accepts `/routine/ABC123`, `/u/sam?x=1#a`, `/home`. Refuses `https://evil.example`, `//evil.example`, `/\evil.example`, `/%5Cevil.example`, `/%2F%2Fevil.example`, `javascript:alert(1)`, `/login?next=/home`, `/a b`, `/%`, `''`, null.

### 2. `lib/auth-context.tsx`

Add `setup?: 'none' | 'open' | 'finished'` to `User`, and `'average'` to `sex`. Nothing else. If `'average'` causes a type error in a file you do not own, leave `sex` alone and report it.

### 3. Login page

- On mount: `rememberNext(params.get('next'))`. Delete `useLanding`; use `landing(user)` everywhere, including `redirectUrlComplete`, which becomes `'/'` (that page picks the way).
- **Navigate from one place only**: the effect on `user`. Remove the extra `router.replace` after `login()`. `takeNext` empties the store, so asking twice would lose the link. Guard the effect with a ref: React runs effects twice in development.
- The email field starts with `takeEmail() ?? ''`; when there is one, show the email form open.
- `PasswordOnly` gets the "Don't have an account? Get started" footer that `ClerkSignIn` has. Without it a new person on a shared link is stuck here.
- Errors: show `data.message`. No answer from the server: "Can't reach RepRush. Check your signal and try again."

### 4. Invite (`Activate`)

- On mount `GET /auth/invite/:token`; show `BrandLoader` meanwhile. Add `authApi.invite(token)` in `lib/api/auth.ts`.
- `open`: today's form, with the email from the server. Ignore `?email=`.
- `expired`: title "This invite ran out", "Invites last 14 days. Ask for a new one." `used`: "Already used", "Log in with your email and password.", button "Log in" to `/login`. `unknown`: "This link isn't valid", "Copy all of it, or ask for a new one."
- Somebody is logged in and `user.email` differs from the invite's, ignoring case: "You're logged in as {name}", "Log out to use this invite for {email}.", buttons "Log out and go on" (`logout()`, stay on this page) and "Stay logged in" (`/home`). Nothing is written before they choose. The effect that sends logged-in people away must not run on this page before activation.
- After activating: `setToken`, `await refresh()`, then `landing`. Today the page skips `refresh`, so the shell may still think nobody is logged in.
- No answer: the message above, and "Try again".

### 5. Sign-up page and the exchange

- `rememberNext(params.get('next'))` on mount. `useSearchParams` needs a `<Suspense>` wrapper here, as the login page has; without it `next build` fails.
- Code `email_taken`: show the message and a button "Log in instead" that calls `carryEmail(email)` and goes to `/login`.
- Stop sending a made-up name: remove `name` from the register call in `PasswordSignUp`, and in `clerk-gate.tsx` send `clerkUser?.firstName` only when there is one. Keep `handleFromEmail`: Clerk itself still wants a username.
- After a successful register: `clearReferralCode()`.
- Someone already logged in: `landing(user)` instead of `/home`.
- New accounts still go to `/welcome?setup=1`. In `PasswordSignUp` set a ref before `refresh()`, so the "already logged in" effect does not also fire and race it to Home.

### 6. `sso-callback/page.tsx`

`signInForceRedirectUrl="/"`. In `app/page.tsx` replace the last line with: `landing(user)`, except that `/welcome` still wins while the old `setupInProgress()` is true. C5 removes that exception.

## Edge cases

- **73** `next` survives login, sign-up, Google and setup. **29** button with the email carried over. **34** four pages. **32** the one message from the server is shown as it is.
- **31** partly: `/login?error=clerk` keeps working; the closed Google window is C4.
- **Existing users**: `/login?token=`, `/sign-in`, `/login?next=` and old bookmarks all still work.

## Prove it

```bash
bash tools/check.sh quick
node tools/stack.mjs up c --build
```

In Chrome at `http://localhost:4130`, 390 px wide:

1. `/login?next=/routine/DEVPPL`, log in as `maya@reprush.test`: the shared routine opens. Reload `/`: Home, not the routine again.
2. `/login?next=https://evil.example`, then `//evil.example`, then `/%5Cevil.example`: Home each time.
3. Signed out, open `/routine/DEVPPL`, "Get started", sign up, finish the old setup: note where you land. Home is right for now; C5 makes it the routine.
4. Sign up with `test@reprush.test`: message and button; the button opens Log in with the email filled in.
5. Invite somebody from Admin, take the link from `tools/robot/out/backend.log`. Open it logged in as admin: "You're logged in as". Log out and go on, set a password: you are in. Open the link again: "Already used". Change one letter: "This link isn't valid".
6. Stop the API, try to log in: the "Can't reach RepRush" line.

No console errors. Then `node tools/stack.mjs down c && bash tools/check.sh`, which also proves the Suspense wrapper.

## Not in this piece

New looks. `/invite/[token]` (Phase 2). Google, codes and reset (C4). Setup itself (C5). Any edit to `/routine` or `/u` (squad E).

# P1-C4: One door for signing in, and a local stand-in

> **Parked** (decision 17, frontend first). The door moved to `F-C2` and `F-C3`, with a sample door in place of the stand-in server. Left for later: nothing, unless the stand-in server is still wanted.

**Goal.** Screens talk to one hook, `useAuthDoor()`, and don't know whether Clerk, a local stand-in or plain passwords is behind it. The stand-in lets us click through Google, Facebook, the email code and the reset code here, and cannot exist on a server.

**Order.** After C1 and C3. Can be built at the same time as C5. Files shared with C5: none.

## Read first

- `docs/v3/contracts/account.md`: the last section, and "Signing up and in".
- `frontend/src/components/auth/dev-login.tsx`, the header and lines 55–75: why the `NODE_ENV` test must wrap the *read*.
- `frontend/src/components/auth/clerk-gate.tsx`, whole file. Hooks from Clerk throw outside `<ClerkProvider>`, so a door is chosen once, at module load.
- `frontend/src/app/sign-up/page.tsx` 48–230 and `login/page.tsx` `ClerkSignIn`: the Clerk calls you will move. They work in production. Move them, don't improve them.
- `backend/src/auth/clerk.service.ts` and `auth.service.ts` `loginWithClerk`.
- `MEMORY.md` 980–1075: rulings about Clerk. Verified email only; the username is required there.

## Build, server

### 1. `auth/standin.service.ts` (new)

- `export function standinAllowed(env: { NODE_ENV?; AUTH_STANDIN?; CLERK_SECRET_KEY? }): boolean`: `NODE_ENV === 'development' && AUTH_STANDIN === '1' && !CLERK_SECRET_KEY`. Exactly `development`: an unset value is off.
- On start, when on: `logger.warn('STAND-IN SIGN-IN IS ON. Local use only.')`.
- In memory: tokens (`standin.` plus 32 random hex characters) with an identity, valid 10 minutes, usable more than once because the exchange uses one twice; pending codes per email and purpose.
- `owns(token)`: false whenever it is off. `identify(token)`: the identity. For the unverified kind it throws the same `email_unverified` error as Clerk's.
- Clerk ids: `standin_` plus the lower-case email. The same person comes back after a restart.
- `checkCode(code)`: `424242` ok; `000000` `code_expired`; `111111` `code_used`; else `code_wrong`. With no code asked for: `code_wrong`.
- Selfcheck: the truth table of `standinAllowed`, with `production`, `undefined`, `'test'`, a missing flag and a present Clerk key all off.

### 2. `auth/standin.controller.ts` (new), `@Public()`, prefix `auth/standin`

A guard on the whole controller answers 404 when it is off, **or** when the request carries `cf-connecting-ip` or `x-forwarded-for`: anything that came through the tunnel has them. Hide the routes from Swagger.

| Route | Does |
|---|---|
| `POST social { provider, who: 'new' \| 'known' \| 'unverified', email? }` | `{ token }`. `new`: a random `new-…@reprush.test`, name "Sam Tester" |
| `POST signup/start { email, password }` | `email_taken` when known; the password rule from C1; else `{ ok: true }` |
| `POST reset/start { email }` | always `{ ok: true }` |
| `POST code/check { email, code, purpose }` | `{ ok: true }` or 400 with the code's error. For a reset, an unknown email answers `code_wrong` to everything |
| `POST reset/finish { email, password }` | needs a right code in the last 10 minutes, once. Saves the hash. `{ ok: true }` |
| `POST invite { state: 'open' \| 'expired' \| 'used' }` | makes an invited account, returns `{ token, email }`; `expired` sets `inviteSentAt` 15 days back |

Code messages: wrong "That code isn't right. Check the newest email.", expired "That code ran out. Send a new one.", used "That code was already used. Send a new one."

### 3. Hook it up

`ClerkService.identify`: first line, `if (this.standin.owns(token)) return this.standin.identify(token)`. `enabled` still means Clerk only. `removeUser` returns true for `standin_` ids without calling anyone. `providers()` adds `standin`. The real `loginWithClerk` and `register` run unchanged, which is the point: the stand-in tests them.

## Build, web

### 4. `components/auth/door/types.ts`

```ts
export type DoorCode = 'cancelled' | 'code_wrong' | 'code_expired' | 'code_used' | 'email_taken'
  | 'slow_down' | 'linked_elsewhere' | 'offline' | 'unknown';
export class DoorError extends Error { constructor(public code: DoorCode, message: string) { super(message); } }

/** Methods throw DoorError. After success `user` in useAuth() changes; the page's own effect moves on. */
export interface AuthDoor {
  kind: 'clerk' | 'standin' | 'password';
  ready: boolean;
  social: boolean;                 // show Google and Facebook
  canReset: boolean;
  returned: DoorError | null;      // why the last Google or Facebook trip failed
  logIn(email: string, password: string): Promise<void>;
  goSocial(provider: 'google' | 'facebook', from: 'login' | 'sign-up'): Promise<void>;
  signUp(email: string, password: string): Promise<'in' | 'code'>;
  confirmEmail(code: string): Promise<void>;
  resendCode(): Promise<void>;     // for whichever code was asked for last
  startReset(email: string): Promise<void>;      // resolves the same for unknown emails
  checkResetCode(code: string): Promise<void>;
  setNewPassword(password: string): Promise<void>;
}
```

### 5. The three doors and `index.ts`

- `index.ts`: `export const useAuthDoor: () => AuthDoor = clerkEnabled ? useClerkDoor : standinOn ? useStandinDoor : usePasswordDoor`, with `standinOn = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_AUTH_STANDIN === '1'`.
- `exchange.ts`: `exchangeToken(token, name?)`, the body of `ClerkBridge`'s async block: `authApi.clerk`, then `register` when `needsSignup`, then `setToken` and `clearReferralCode`. The bridge and the stand-in both use it, so there is one copy.
- `password-door.ts`: `logIn` through `useAuth().login`; `signUp` through `authApi.register`, returns `'in'`; `social` and `canReset` false; the rest throws `unknown`.
- `standin-door.ts`: **every function starts with** `if (process.env.NODE_ENV !== 'development') throw new Error('stand-in')`, so the build drops what follows. `signUp` calls `signup/start`; `confirmEmail` checks the code, then registers with email and password. `goSocial` opens `/sso-callback/standin?provider=…&from=…`. `setNewPassword` finishes the reset, then logs in. Keep email and password in a ref, never in storage.
- `clerk-door.ts`: the moved code, including `fillRequiredFields` and the "resume an unfinished signup" effect.
  - `logIn`: Clerk first, then our own database, as today. When both fail show **our** message only.
  - Reset: `create({ strategy: 'reset_password_email_code', identifier })`; `attemptFirstFactor({ strategy, code })` until `needs_new_password`; `resetPassword({ password })`; `setActive`.
  - **Clerk does not know the email** (`form_identifier_not_found`): accounts from before Clerk have their password only in our database, so today they cannot reset it at all. Start `signUp.create({ emailAddress })` with an email code instead and resolve the same way. `checkResetCode` then confirms the email, `setNewPassword` calls `signUp.update({ password })` plus `fillRequiredFields`, and the bridge joins it to the old account by verified email. An address nobody used ends as a new account in setup, after its owner proved it.
  - `returned`: `signIn.firstFactorVerification.error` or `signUp.verifications.externalAccount.error`, any code: `cancelled`.
  - Errors: `form_code_incorrect` is `code_wrong`, `form_identifier_exists` is `email_taken`, `verification_expired` is `code_expired`, anything else keeps Clerk's `longMessage` as `unknown`. Only the first two and `form_identifier_not_found` appear in the installed package; mark the third `// unverified: needs the first real run`.
- `cancelled` says: "No problem, nothing happened. Try again, or use your email." In the other two doors `returned` comes from `?error=cancelled`; `?error=clerk` keeps its text.

### 6. `app/sso-callback/standin/page.tsx`

Under `/sso-callback` because that prefix is already allowed signed out. `notFound()` first, unless `standinOn`. Plain old-style page, title "Stand-in for Google" or Facebook, buttons: "New person", "test@reprush.test", "Another email" with a field, "Email not verified", "Close the window". The last goes to `/{from}?error=cancelled`. The others get a token, `exchangeToken`, `refresh`, then `/`.

### 7. Old pages use the door

`login/page.tsx` and `sign-up/page.tsx`: one component each instead of a Clerk and a password version, same look. Keep C3's work. Keep `<div id="clerk-captcha" />` on sign-up and add it to the reset form. Keep `DevLogin`. The reset form stays one page: on Save call `checkResetCode`, remember that it passed, then `setNewPassword`, so a refused password does not use the code up. When `kind === 'standin'` show one small line under a code field: "Stand-in codes: 424242 works, 000000 ran out, 111111 used".

### 8. Settings

Put `AUTH_STANDIN=1` in `c/backend/.env` and `NEXT_PUBLIC_AUTH_STANDIN=1` in `c/frontend/.env.local` (both untracked). Add both, blank, with a "local only" comment, to `backend/.env.example` and `frontend/.env.local.example`. The Director adds them to `tools/squad.sh`.

## Edge cases

- **30** known email from Google: same account, `linked: true`; not verified: refused. **31** Close the window. **33** three codes, three messages. **29** `email_taken` through the door.
- **32** `startReset` looks the same for unknown emails.

## Prove it

`tools/checks/standin.mjs [port]`:

1. `social known` with `test@reprush.test`, then `/auth/clerk`: the same user id as password login. `unverified`: 401 `email_unverified`. `new`: `needsSignup`, register, `setup: 'open'`, then delete it as admin.
2. The four code answers. Reset for `nadia@reprush.test`: finish without a code is refused; with the code the new password logs in; put `TestRush@2025` back the same way.
3. Any stand-in route with an `x-forwarded-for` header: 404.
4. By hand, after `node tools/stack.mjs down c` (two servers on one database file overwrite each other): in `c/backend` run `NODE_ENV=production AUTH_STANDIN=1 PORT=4131 node dist/main.js`. `POST /api/auth/standin/social` gives 404 and `/api/auth/providers` says `standin: false`. Stop it with `down c`.

In Chrome: new person by Google reaches setup; Close the window shows the calm line; email sign-up with each code; reset; log in with the old password form.

```bash
node tools/stack.mjs down c && bash tools/check.sh
grep -rlE "auth/standin|424242|Stand-in" frontend/.next/static frontend/.next/server && echo LEAK || echo clean
```

It must say `clean`, built **with** the flag set to 1.

**Cannot be tested here:** everything in `clerk-door.ts`. Say so in your report and list its four paths for the first real run: Google, email code, reset, reset for a pre-Clerk account.

## Not in this piece

New looks, the 30 s resend countdown and the three reset screens (Phase 2). Real emails. Any call to Clerk.

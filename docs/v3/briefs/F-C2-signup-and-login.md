# F-C2: sign up, log in, the email code

**Needs** F-C0 and kit A1, A2, A3. Beside F-C1. Frontend only. The door (parts 1 to 3) needs no kit, so start there if the kit is late.

**Goal.** An account in under a minute, by Google, Facebook or email, and back in as fast. Screens talk to one hook and never know which service is behind it.

**Screens:** `signup` `/sign-up`; `login` `/login`; and two the design lacks: `verify` `/sign-up?step=code`, `emailused`, a question over `/sign-up`.

## Read first

- `docs/v3/contracts/account.md`: "Today: frontend first". `docs/v3/contracts/code/next-path.ts`: `landing` and why `takeNext` works once.
- `docs/v3/contracts/kit.md`: `TextField`, `CodeField`, `Button`, `BackBar`, `Screen`, `Say`, `Dialog`. `DESIGN.md`, "Words".
- `frontend/src/app/sign-up/page.tsx` 48–230 and `login/page.tsx` 72–290: the Clerk calls. They work in production. **Move them, don't improve them.** `components/auth/clerk-gate.tsx`, whole. `components/auth/auth-ui.tsx` 128–190: the two logos and `clerkError`.
- `components/auth/dev-login.tsx`, header: why the `NODE_ENV` test must wrap the *read*.
- Look: `docs/brand-anime/round-3/build/screens-a.js` 15 and 57, `screens-c.js` 32–33. Picture: `preview/onboarding.png`.

## Build

### 1. `components/auth/door/types.ts`

```ts
export type DoorCode = 'cancelled' | 'code_wrong' | 'code_expired' | 'code_used' | 'email_taken' | 'offline' | 'refused';
export class DoorError extends Error { constructor(public code: DoorCode, message: string) { super(message); } }

/** Methods throw DoorError with words ready to show. After success `user` in useAuth() changes, and the page moves on by itself. */
export interface AuthDoor {
  ready: boolean;                 // false while Clerk loads
  social: boolean;                // show Google and Facebook
  canReset: boolean;              // show "Forgot your password?"
  busyReturning: boolean;         // back from Google, still being finished
  hint: string | null;            // the sample door's line about its codes
  pendingEmail: string | null;    // who a code was sent to; null after a reload that lost it
  logIn(email: string, password: string): Promise<void>;
  goSocial(provider: 'google' | 'facebook', from: 'login' | 'sign-up'): Promise<void>;
  signUp(email: string, password: string): Promise<'in' | 'code'>;
  confirmEmail(code: string): Promise<void>;
  resendCode(): Promise<void>;                   // whichever code was asked for last
  startReset(email: string): Promise<void>;      // the same answer for an email nobody uses
  checkResetCode(code: string): Promise<void>;
  setNewPassword(password: string): Promise<void>;
}
```

### 2. Three doors and `index.ts`

`useAuthDoor` is picked once, when the file loads, because Clerk's hooks throw outside its provider: `clerkEnabled ? useClerkDoor : sampleOn ? useSampleDoor : usePasswordDoor`.

**`enter.ts`**, shared: `enter({ token, user }, isNew)`: in this order `if (isNew) { openSetup(user.id); clearReferralCode(); }`, `setToken(token)`, `await refresh()`. The order matters: when somebody else was logged in before, `refresh` reloads the page and nothing after it runs.

**`password-door.ts`**: `logIn` through `useAuth().login`. `signUp`: `authApi.register({ email, password, name: NO_NAME, referralCode })`, `enter(…, true)`, `'in'`. `social` and `canReset` false; the rest throws `refused`.

**`sample-door.ts`**, for this computer: `sampleOn = process.env.NODE_ENV === 'development' && !!process.env.NEXT_PUBLIC_DEV_ACCOUNTS`. **Every function starts with** `if (process.env.NODE_ENV !== 'development') throw new Error('sample door')`, so a real build drops the rest.

- `logIn`: the real one.
- `signUp`: really registers, so a used email is refused here and now. Holds the answer in a module variable and returns `'code'`. `confirmEmail` checks the code, then `enter(held, true)`.
- Codes: `424242` right, `000000` ran out, `111111` used, anything else wrong. `hint`: "Sample codes: 424242 works, 000000 ran out, 111111 was used."
- `goSocial`: `/sso-callback/sample?provider=…&from=…`, a plain page with three buttons: "New person" (registers `new-<time>@reprush.test`, then `enter(…, true)`), "Someone we know" (logs in the first dev account), "Close the window" (`/<from>?error=cancelled`). `notFound()` first when `sampleOn` is false.
- `setNewPassword`: nothing can really change a password here, so it logs in the dev account with that email; for any other: "Sample reset only works for the test accounts." Export the accounts from `dev-login.tsx`, still behind its `NODE_ENV` test.

**`clerk-door.ts`**: the moved code, with `fillRequiredFields` and the effect that resumes an unfinished sign-up (`busyReturning`; when it finds an unverified email, `pendingEmail` is set and the page goes to `verify`).

- `logIn`: Clerk first, then our own login, as today. Both fail: our words.
- Reset: `create({ strategy: 'reset_password_email_code', identifier })`, `attemptFirstFactor({ strategy, code })` until `needs_new_password`, `resetPassword({ password })`, `setActive`.
- An email Clerk does not know (`form_identifier_not_found`): accounts from before Clerk have their password only with us. Start `signUp.create({ emailAddress })` with an email code instead, and resolve the same. `checkResetCode` confirms the email, `setNewPassword` sets it with `signUp.update({ password })` and `fillRequiredFields`; the bridge joins it to the old account by its verified email.
- `redirectUrlComplete: '/'`: that page picks the way.
- `form_code_incorrect` is `code_wrong`, `form_identifier_exists` `email_taken`, `verification_expired` `code_expired`, anything else `refused` with Clerk's own words. Mark `verification_expired` `// unverified: needs the first real run`.
- Keep `<div id="clerk-captcha" />` on `signup` and `forgot`: without it Clerk refuses every sign-up when bot protection is on.

**`clerk-gate.tsx`**: after its `register`, `enter(created.data, !('needsSignup' in created.data))`: when that email already had an account the server logs in instead, and an old account must never be sent to setup. Its name is `clerkUser?.firstName || NO_NAME`, never the first half of the email, which would show it to strangers. Then no `router.replace`: the page moves on.

### 3. Words for errors, `door/words.ts`

| When | Words |
|---|---|
| Log in, 401 | That email and password don’t match. Try again, or reset your password. |
| Log in, the server's text has "not yet activated" | Open the link in your invitation email first. |
| 429 | Too many tries. Wait a minute, or reset your password. |
| `code_wrong` / `code_expired` / `code_used` | That code isn’t right. Check the newest email. / That code ran out. Send a new one. / That code was already used. Send a new one. |
| `cancelled` | No problem, nothing happened. Try again, or use your email. |
| `/login?error=clerk` | We couldn’t finish logging you in. Try again. |
| No answer | Can’t reach RepRush. Check your signal and try again. |

The log in words are the same whether or not the email exists.

### 4. Where people go

- `rememberNext(params.get('next'))` on `/login` and `/sign-up`, before anything else.
- **One place navigates**: an effect in a small shared hook, `useLandWhenIn()`: `user` is there → `go(landing(user), { replace: true })`, once, guarded by a ref because React runs effects twice in development and `takeNext` works once. No other line on these pages navigates after a login. The `?next=` in today's page is followed unchecked, also to other websites; that code goes, and so does the `router.replace` in `dev-login.tsx`.
- `app/page.tsx`: signed out `/welcome`; else `setupInProgress() ? '/welcome?setup=1' : landing(user)`.
- `sso-callback/page.tsx`: both forced addresses become `/`.
- `/login?token=…` belongs to F-C3. Until then keep the old `Activate` and its branch as they are.
- `app/welcome/old-setup.tsx` (or `page.tsx` when F-C1 is not merged): where it calls `clearProgress()`, also `closeSetup(user.id)`, or the old questions would start again after every login. F-C4 deletes the file.

### 5. Files

`components/auth/signup-form.tsx`, `verify-form.tsx`, `login-form.tsx`, `social-buttons.tsx`; the two pages only choose. Both pages keep their `<Suspense>`.

## The screens

### `signup`, `/sign-up`

`BackBar title="Create account" parent="/welcome?slide=4"`. `Say pose="wave"`: "Save it all, so I can keep judging you kindly." `TextField` Email (`email`, `autoComplete="email"`), Password (`password`, `autoComplete="new-password"`, hint "At least 8 characters"). Then "or" in `text-mute`, centred, and the social buttons. Then in `t-s text-mute`: "By signing up you agree to the terms and privacy policy.", the two as links to `/terms` and `/privacy`. `foot`: "Create account".

| Control | Goes to |
|---|---|
| Back | `/welcome?slide=4` |
| "Create account" | `verify`, or with `'in'` straight on: `/welcome?setup=meet` |
| "Continue with Google", "Continue with Facebook", both `line` with their logo | Google or Facebook, then `/welcome?setup=meet`. Someone who already has an account: Home |
| Email in use | `emailused` |

- Checks on leaving a field: "Enter a real email address." when it has no `@` with something on both sides, "At least 8 characters."; over 128: "That’s too long. 128 characters at most." The button works once both are fine, else its `why` is the first of these.
- A `<form>`, so Enter works and the phone offers to save the password.
- Other errors: a line with `role="alert"` above the button.

### `emailused`, over `/sign-up`

`Dialog pose="face-wink"`, title "We’ve met.", body "<email> already has an account. Log in and pick up where you left off." The email breaks anywhere rather than run off the screen.

| Control | Goes to |
|---|---|
| "Log in" | `carryEmail(email)`, `/login`, with the email filled in |
| "Reset my password", `line`, only with `canReset` | `carryEmail(email)`, `/login?reset` |
| "Use another email", `quiet`, or closing it | back to the form, cursor in Email, password kept |

### `verify`, `/sign-up?step=code`

`BackBar title="Check your email" parent="/sign-up"`. `Say pose="point"`: "Six digits. Go and get them, I’ll hold the bar." Under it "We sent a code to <email>." `CodeField label="6-digit code" length={6}`, focused. `hint` when there is one. `foot`: "Confirm", then "Send it again", `line`.

| Control | Goes to |
|---|---|
| Back, and "Wrong email? Change it", `quiet`, under the code | `/sign-up`, email kept, password not |
| "Confirm", or the sixth digit | `/welcome?setup=meet` |
| "Send it again" | sends one, `toast("New code sent.")`, clears the field. Locked for 30 s: "Send it again in 24 s" |

- An error shows under the code and stays until the next digit. After `code_expired` and `code_used` "Send it again" unlocks at once.
- The 30 s count from when the code was sent, in `components/auth/resend.ts` as a time and not a counter, so a sleeping phone is right. F-C3 uses it too.
- Opened without `pendingEmail` (a reload): replace with `/sign-up`.
- "Not there? Look in spam." in `t-s text-mute` after 30 s.

### `login`, `/login`

`BackBar title="Log in" parent="/welcome"`. `Say pose="wave"`: "Oh, you came back. I kept your spot warm." With `?again=1` instead: "Quick check. Still you?" Email (starts with `takeEmail()`), Password (`autoComplete="current-password"`), "Forgot your password?" as a `quiet` small button, "or", the social buttons, `<DevLogin/>`. `foot`: "Log in".

| Control | Goes to |
|---|---|
| Back | `/welcome` |
| "Forgot your password?" | `carryEmail(email)`, `/login?reset` |
| "Log in", Google, Facebook | the page they came from, else Home; an admin `/admin`; setup when it is still owed |
| "New here? Get started", `quiet`, last | `/sign-up`. The design lacks it; without it a new person on a shared link is stuck |

A wrong password keeps the email, empties and focuses the password. No counting on the phone.

## States

Both pages: `door.ready` false: fields can be typed in, buttons `busy`. `busyReturning`: `RepLifting` and "Finishing up…". Already logged in: `landing` at once, no flash of the form. Offline: the buttons try, and say the last line of the table.

## Edge cases

**29** `emailused`. **30** the server joins them; untouched. **31** `cancelled`. **32** one text for both, the 429 text waits for the server. **33** three codes. **73** `next` through Google and the code. **92** the button's lock. **97** `foot` above the keyboard. **100** labels, alerts, focus after the dialog.

## Prove it

`bash tools/check.sh quick && node tools/stack.mjs up <your copy> --build`. In Chrome at 390 px, Ink and Chalk:

1. New email → `verify`: 123456, 000000, 111111 each say their words, 424242 goes on to `/welcome?setup=…`. `localStorage.reprush_setup_open` holds the new id.
2. `test@reprush.test`: `emailused`. "Log in": the email is filled in. "Use another email": the password is still there.
3. "Send it again" counts down; reload on `verify`: back at `/sign-up`.
4. Google → New person: setup. Google → Close the window: the calm line. Google → Someone we know: Home, never setup.
5. `/login?next=/routine/DEVPPL` as `maya@`: that routine; `/` afterwards: Home. `/login?next=https://evil.example` and `//evil.example`: Home.
6. Wrong password for `maya@` and for `nobody@reprush.test`: the same words. Stop the API: "Can’t reach RepRush…".
7. 320 px, 200% text, a window 500 px high: button visible, nothing cut. No console errors.
8. `node tools/stack.mjs down <your copy> && bash tools/check.sh`, then
   `grep -rlE "424242|sample door|TestRush" frontend/.next/static frontend/.next/server && echo LEAK || echo clean`: `clean`.

**Cannot be tested here:** all of `clerk-door.ts`. Say so, and list Google, email code, reset, and reset for an account from before Clerk for the first real run.

## Not in this piece

The reset screens and the invite (F-C3); their methods exist, unused. `sessionout` (squad A). Any call to Clerk or Google.

# F-C3: a new password, and an invite

**Needs** F-C2 and kit A1, A2, A3. Beside F-C4 to F-C7. Frontend only. **The Director first adds `'/invite'` to `PUBLIC_ROUTES` in `lib/api/client.ts`**: without it a signed-out visitor is thrown to `/login` by the 401 on `/auth/me`.

**Goal.** Somebody who forgot their password is back in within a minute, and somebody who was invited is one password away from the app.

**Screens:** `forgot` `/login?reset`; `sent` `/login?reset=code`; `newpass` `/login?reset=new`; `invited` `/invite/[token]`.

## Read first

- `components/auth/door/types.ts` and `sample-door.ts`, `components/auth/resend.ts`, `verify-form.tsx` (F-C2): the code screen is the same shape.
- `docs/v3/contracts/account.md`: "Today", and "Signing up and in" for the invite states.
- `docs/v3/contracts/kit.md`: "An endpoint that does not exist yet".
- `frontend/src/app/login/page.tsx`, `Activate`: the old invite form. Invite mails point at `/login?token=…&email=…`.
- Look: `docs/brand-anime/round-3/build/screens-c.js` 28–31.

## Build

- `components/auth/reset-form.tsx`: the three reset screens. `app/login/page.tsx` picks by `reset`: present and empty, `code`, `new`. Anything else is `forgot`.
- `app/invite/[token]/page.tsx` and `components/auth/invite-form.tsx`.
- `/login?token=X`: replace with `/invite/X`, passing on `email` and `next`. Old mails must work for good.
- `lib/api/auth.ts`: `invite(token)`, marked `// SAMPLE: GET /auth/invite/:token`, from `lib/sample/start.ts`:

```ts
type Invite = { state: 'open'; email?: string; name?: string; from?: string } | { state: 'expired' | 'used' | 'unknown' }
```

  Tokens `sample-expired`, `sample-used`, `sample-unknown` give those states; `sample-omar` gives open, `sam@mail.com`, from "Omar". Any other token is open with nothing known, and the real `authApi.activate` decides.
- Delete `Activate`, `phase` and everything in `auth-ui.tsx` that nothing imports now.

## The screens

### `forgot`, `/login?reset`

`BackBar title="Reset password" parent="/login"`. `Say pose="face-wink"`: "Happens to the best of us. What’s your email?" Email, starting with `takeEmail()`. `foot`: "Send me a code". The design says "link", but a code is what gets sent.

| Control | Goes to |
|---|---|
| Back | `/login` |
| "Send me a code" | `/login?reset=code`, also when nobody uses that email |

When `canReset` is false (no mail service): no field, "Password reset isn’t set up here. Ask whoever runs this RepRush.", button "Back to log in" → `/login`.

### `sent`, `/login?reset=code`

`BackBar title="Reset password" parent="/login?reset"`. `Say pose="point"`: "Check your email." Under it "If <email> has an account, a 6-digit code is on its way." `CodeField`, `hint`, `foot`: "Continue", "Send it again" `line`.

| Control | Goes to |
|---|---|
| Back | `/login?reset`, email kept |
| "Continue", or the sixth digit | `/login?reset=new` |
| "Send it again" | as on `verify`: a new code, 30 s lock with countdown |

Wrong, expired and used codes as on `verify`. Opened without `pendingEmail`: replace with `/login?reset`.

### `newpass`, `/login?reset=new`

`BackBar title="New password" parent="/login"`. `Say pose="face-grit"`: "Make it strong. You know how." "New password" and "Type it again", both `autoComplete="new-password"`. Under them a line that turns green with a tick as soon as it is true: "At least 8 characters". A hidden `username` field with the email, so password managers save the right pair. `foot`: "Save and log in".

| Control | Goes to |
|---|---|
| Back | `/login`. Typed something: `useUnsavedGuard` asks first |
| "Save and log in" | the page they came from, else Home |

- "These don’t match." under the second field, on leaving it, and gone while it is right.
- A refused password (Clerk knows leaked ones) shows its words, and the code stays good: that is why checking the code and saving are two calls.
- Opened without a checked code: replace with `/login?reset`.

### `invited`, `/invite/[token]`

No back arrow. While `invite()` loads: bones for the picture and two lines. `foot`: "Join".

Open: `Avatar person={{ name: from, avatarId: 'omar' }} size={104}`, or `Rep pose="wave" height={180}` when we don't know who. Title in `t-d1`: "<from> wants you in.", or "You’re invited." Text: "You’ve been invited to train on RepRush. Pick a password and you’re done." The email as a line of text when we know it (from the answer, else from `?email=`), not a field: it can't be changed. "Password" with the 8 characters line. "I already have an account" `quiet`.

| Control | Goes to |
|---|---|
| "Join" | `authApi.activate(token, password)`, `enter(…, true)`, then `/welcome?slide=1` |
| "I already have an account" | `/login` |

Here `useLandWhenIn` is **not** used: the slides come first, and setup after them. Until F-C4 is merged a logged-in person on a slide is sent to `/home`; that is known.

| State | Title | Text | Button |
|---|---|---|---|
| `expired` | This invite ran out. | Invites last 14 days. Ask for a new one. | "I have an account" → `/login` |
| `used` | Already used. | Log in with your email and password. | "Log in" → `/login` |
| `unknown`, and a 400 from `activate` | This link isn’t right. | Copy all of it, or ask for a new one. | "Go to RepRush" → `/welcome` |
| Logged in as somebody else | You’re logged in as <name>. | Log out to use this invite. | "Log out and go on" → `logout()`, stays here; "Stay logged in" `line` → `/home` |
| No answer | the kit's `ErrorState`, what "this invite" | | "Try again" |

`EmptyState` with `face-shock`, but `wave` for "You’re logged in as". That state wins over all others and nothing is written before they choose. Work it out once, when the page opens: after "Join" there is a `user` too. When the server sends the same words for `used` and `unknown`, as today, `unknown` is right.

## Edge cases

**32** `forgot` and `sent` say the same for an email nobody uses. **33** codes. **34** the table. **73** a remembered link survives the reset. **92 97 100** as F-C2.

## Prove it

As F-C2, plus:

1. Log in → Forgot (email carried over) → code 000000, 111111, 123456, then 424242 → two different passwords, then the same: Home as `test@reprush.test`. The old password still works afterwards: the sample changes nothing.
2. Back at each step lands on its parent. `/login?reset=new` typed in: `/login?reset`.
3. `/invite/sample-omar`, `-expired`, `-used`, `-unknown`: each as in the table. Pressing Join on `sample-omar`: "This link isn’t right.", because the server does not know it.
4. A real one: in Admin invite somebody, take the link from the backend's log in `tools/robot/out/backend.log`, open it signed out: you land on `/invite/…`, set a password, see the slides. The id is in `reprush_setup_open`.
5. The same link logged in as `maya@`: "You’re logged in as".
6. `localStorage['reprush.sample'] = 'fail'` on an invite: "Try again" works after removing it.
7. The `grep` for leaks from F-C2 says `clean`.

## Not in this piece

Real mails. The server's invite states. Changing a password in Settings (squad A).

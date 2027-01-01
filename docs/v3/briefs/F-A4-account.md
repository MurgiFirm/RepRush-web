# F-A4: your account, and leaving it

**Needs:** F-A2, P1-A6. `sessionout` needs F-C2 (`login`). **Beside:** F-A3, F-A5, F-A6, F-A7. Frontend only.

**Goal.** Everything about how you log in on one page, and a way out that is honest. **The server cannot delete an account or hand out a file yet, so these screens are complete but say plainly that nothing happened.**

**Screens:** `account` `/settings/account`, `changepass` `/settings/password`, `deleteacc` `/settings/delete`, `sessionout`.

## Read first

- `docs/v3/contracts/settings.md`: "Account data". Every shape below comes from there.
- `backend/src/auth/auth.controller.ts`, `change-password`: 400 "Current password is incorrect". `frontend/src/lib/api/auth.ts`, `lib/api/errors.ts`, `lib/sample/index.ts`.
- `docs/v3/contracts/accounts.md`: the table in "The rule", and `askForLogin`.
- The look: `screens-c.js` 154–156, 193; `preview/profile.png`, `preview/edge-cases.png`.

## Build

### `lib/api/account.ts` (new), and out through `lib/api/index.ts` (ask the Director for that line)

```ts
accountApi.loginKind(): { password: boolean; google: boolean }     // SAMPLE: GET /users/me/login-kind
accountApi.remove(b: { confirm: 'DELETE'; password?: string })     // SAMPLE: POST /users/me/delete
```

- `loginKind` can be told from the real person until then: `google = !!user.clerkUserId`, `password = !!user.passwordSetAt || !google`. It takes `user`, answers through `sample()`. `google` really means "signs in through Clerk"; a person with email and code through Clerk also gets it, which is why the row below is worded as it is.
- `remove`: `confirm` not `DELETE` → `sampleError('confirm_missing', …)`. Otherwise **always** `sampleError('not_built', 'Deleting isn’t switched on yet. Nothing was deleted.')`. It must never answer `{ ok: true }`: a person who believes their data is gone when it isn't is the worst bug this app can have.
- No function for the download: see below.

### `account`, parent `/settings`

- **Sign in:** `ListRow` `user` "Email", sub the address, no arrow, long ones cut in the middle ("sowad.long…@mail.com") with the whole in `aria-label`. `lock` "Change password" → `/settings/password`. `globe` "Google", sub "Connected" or "Not connected", no button: connecting starts at the login page with the same email, so sub for not connected is "Log in with Google once, with this email, and it’s connected."
- **Your data:** `folder` "Download everything", sub "A file of every set". Until the server has it, the tap opens `Dialog`, `face-grit`, "Not ready yet.", "Your data is yours, and this button will hand it over. Until then, ask us and we’ll send it by hand.", **Ask for it** → `/settings/feedback?topic=account`, **Later** `line`. Mark `// SAMPLE: GET /export/everything, GET /export/sets`.
- `Button kind="line"` "Delete account" → `/settings/delete`.

### `changepass`, parent `/settings/account`

`TextField` password "Current password" (`current-password`), "New password" (`new-password`), "At least 8 characters." in `t-s text-mute`. `foot` **Change it**.

| When | Shows |
|---|---|
| New one under 8, on leaving the field or on the button | "At least 8 characters." as the field's error |
| New equals current | "That’s the one you have now." |
| 400 | Error under "Current password": "That’s not your current password.", field emptied and focused. The new one stays |
| No answer | toast "No signal, so your password didn’t change." |
| Done | back to Account, toast "Password changed." |

- No password yet (`loginKind().password` false): the page is `EmptyState` `point`, "You don’t have a password.", "You log in with Google. Set one with “Forgot your password?” on the login page.", **Okay** → back.
- Nothing about other phones: changing it does not log them out today.
- `useUnsavedGuard` is not used: half a password is nothing to keep.

### `deleteacc`, parent `/settings/account`

`Rep sad` 220, "This is goodbye?", "Your workouts, ranks, medals and friends all go. We can’t bring them back." `TextField` "Type DELETE to confirm"; upper or lower case, spaces trimmed. With a password: `TextField` "Your password" below it. A `quiet` button "Download everything first", the same as on Account. No teasing, no reasons to stay, no second question.

`foot`: `line` **Delete everything**, disabled with `why` "Type DELETE first." (then "Your password too."); `rush` **Keep my account** → Account.

Order inside the button, for when the server can:

1. Something still waits to be sent (`pendingCount()`): nothing special, it goes too.
2. `disablePush()`, 3 s at most, then `accountApi.remove`.
3. `{ ok: true }`: `clerkSignOut()`, `leaveAccount(true)` from `lib/account.ts` (`true` also removes unsent work), then `window.location.replace('/welcome?gone=1')`. **Nothing on the phone is touched before the server says yes.**
4. Any refusal: stay, `Dialog` `face-shock`, title "Nothing was deleted.", body the server's words, **Okay**. No answer: "We couldn’t reach the server. Your account is as it was." Turn push back on when it was on.

`password_wrong` goes under the password field instead. `last_admin`: "You’re the only admin. Make someone else one first."

### `sessionout`: `components/account/still-you.tsx`

An ended login sends people to `/login?again=1&next=…` (P1-A6). `<StillYou onLogin />` is a `Screen center`: `Rep wave` 310, "Quick check. Still you?", "It’s been a while, so we logged you out. Nothing’s lost.", `foot` **Log in**. With something waiting (`useOnline().pending`): "… Nothing’s lost: 3 changes are waiting on this phone."

In `app/login/page.tsx` (F-C2's file, agreed as one line of theirs plus these): when `again=1` and the button hasn't been pressed, return `<StillYou onLogin={() => setAsked(true)} />`; pressing it shows the login page with its bubble back to the normal words. While C's door says `busyReturning` show C's own waiting state, not this. The email field starts with the cached person's email (`readMine('reprush_user_v1')?.email`), so they only type a password. Not in the address, so a shared link doesn't leak it.

### Old code

Settings row Account → `/settings/account`. Delete `profile/settings.tsx`, its view in `old-page.tsx` or `page.tsx`, and `settings` from `[...old]`'s list, **if F-A3 has landed**; else only its account part. `/profile?view=settings` must then lead to `/settings`.

## Edge cases

**42** `sessionout`; a running workout is never interrupted (P1-A6). **43** log out. **44** another person on `sessionout`'s login: P1-A6 rule 5. **84** `deleteacc`. **87** `last_admin`. **88–91** no loading here: `user` is on the phone. **92** the button is locked while it works. **97** `foot` above the keyboard. **100** error linked to its field.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

390 px, Ink and Chalk, as `arif@reprush.test`:

1. Change the password: wrong current → its error, new one kept. 7 letters. The same. Right → "Password changed." Log out, log in with the new one. **Change it back to `TestRush@2025`.**
2. Delete: button dead until DELETE and a password. Then "Nothing was deleted." Reload: still logged in, workouts there. `GET /auth/me` answers.
3. Offline: the same, with the offline words.
4. Log a set offline, set `reprush_token` to `x` in storage, reload `/home` online: `sessionout`, "1 change is waiting". Log in: the email is filled in, you land on Home, the set arrives (`GET /workouts/sessions/history`).
5. `/login` without `again`: C's page as it was.
6. "Ask for it" opens feedback with "My account" picked (F-A5), or the page before that lands.
7. 320 px, 200% text, a 60-letter email. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Deleting and exporting on the server (P1-A5, parked): this is **the first thing to build when it is unparked**, and the app should not open to strangers before it exists. Changing your email. Connecting Google from here.

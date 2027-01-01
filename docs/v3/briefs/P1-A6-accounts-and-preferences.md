# P1-A6: accounts and settings on the phone

**Two commits, merged apart.** Commit 1 goes in **directly after the Director's `account.ts` and Core changes**: until it is in, a reload with no signal sends people to Welcome and a rest is forgotten. Commit 2 needs A2 and A3 merged. Frontend only. The server stays exactly as it is.

**Goal.** One person's data never shows up for the next one on the same phone, and a login that runs out never costs a set. Every setting has one place to read it and one to change it, and applies at once on all screens.

## Read first

- `docs/v3/contracts/accounts.md`, all of it. `docs/v3/contracts/settings.md`: "Preferences" and "Until the server is unparked".
- `frontend/src/lib/account.ts`, `frontend/src/lib/api/client.ts` (`isPublicRoute`, `askForLogin`), `frontend/src/lib/offline/core.ts`: `syncState`, `flushOutbox`, `subscribe`.
- `frontend/src/lib/auth-context.tsx`, `lib/feedback.ts` 1–70, `lib/push.ts` 88–101, `lib/units.ts` 98–113.
- `frontend/src/components/auth/clerk-gate.tsx` 48–112: it trades a Clerk login for ours when `user` is null and there is no token. You don't edit it, but rule 2 below keeps it working.
- `backend/src/auth/jwt.strategy.ts` 17–22: **the server also accepts a cookie.** So `/auth/me` can answer although this phone has no token, and then nothing may be sent. That is why the token decides here, not the answer.
- For commit 2: `components/kit/shell/saved.ts`, `kit/controls/recent.ts`, `ask` and `toast` in `docs/v3/contracts/kit.md`.

## Commit 1: whose data

### Storage

Replace `localStorage` with `readMine`, `writeMine`, `dropMine` from `@/lib/account`. Names and shapes stay. Drop the `try/catch` around them: they never throw.

| File | Name |
|---|---|
| `app/(tabs)/home/page.tsx` 74–100 | `reprush_home_v1` |
| `app/(tabs)/ranks/page.tsx` 33–70 | `reprush_ranks_v1` |
| `app/(tabs)/profile/header.tsx` 14–40 | `reprush_profile_v1` |
| `app/(tabs)/ranks/calculator.tsx` 53, 132 | `reprush_calc_history_v1` |
| `app/workout/session/[id]/page.tsx` 131, 275, nothing else in it | `reprush_tracker_settings_v1` |
| `components/workout/rest-timer.tsx`, every `KEY` | `reprush_rest_v1` |
| `lib/feedback.ts`, `lib/auth-context.tsx` | `reprush_user_v1` |

In the first three, take `const same = sameAccount()` before the request, and after it stop when `!same()`: no storing, no `setData`.

Leave alone, they belong to the phone: the exercise catalog, theme, referral code, setup's old key.

### `lib/auth-context.tsx`

Same names out: `user`, `loading`, `login`, `logout`, `refresh`.

1. **`user` is whose data this is, not whether the login works.** When the login runs out, `user` stays, so a running workout and the last answers stay on screen.
2. **On a public page, a run-out login counts as nobody.** Otherwise the login page would send them straight back, and the Clerk trade would not start:

```tsx
const shown = user && !canSend() && isPublicRoute(pathname) ? null : user;   // this goes into the context
```

`pathname` from `usePathname()`. Draw again on the window event `NEEDS_LOGIN`.

3. `refresh()`: remember `getToken()`, then ask `/auth/me`.
   - An answer, but `!canSend()`: the cookie spoke. Treat it as "login ended".
   - An answer for an id other than `account()`: an old request. Ignore it.
   - 401 while the token is still the remembered one, or is gone: `expireToken()` if it is still there, then "login ended". 401 with a newer token: ignore.
   - **Anything else, 403 and 500 included, or no answer:** keep the person, or take the cached one. Only a 401 ends a login.
   - "Login ended": keep the person or take the cached one, then `askForLogin()` when `account()` is not null. It does nothing on public pages and during a workout.
4. `accept(person)`, used by `refresh` and `login`: `writeMine('reprush_user_v1', person)`, fire `reprush:prefs` on `window`, `setUser`, then `void flushOutbox()`. Signing in is when a waiting workout should go.
5. **When `accept` gets a different id than the page has shown before** (keep it in a ref), store it and call `window.location.reload()` instead of `setUser`. Screens keep answers in memory, and only a fresh page is sure to forget them.
6. `login()`: `setToken` first, then `accept`.
7. `logout()`:
   - Together, given 3 seconds, errors ignored: `disablePush()` and `authApi.logout()`.
   - `await clerkSignOut()`, with no time limit: if it is skipped, the Clerk trade logs them in again.
   - `leaveAccount()`, `setUser(null)`. It goes nowhere itself.

`lib/push.ts`, `disablePush`: call `sub.unsubscribe()` also when telling the server fails. Offline, the next person would get this person's pushes.

### `lib/feedback.ts`

`getPrefs()` and `cachePref()` go through `readMine` and `writeMine`. `cachePref` fires `reprush:prefs`. Nothing else yet.

## Commit 2: settings, questions, the kit

### `lib/prefs-shape.ts` (new, imports nothing)

- `DEFAULTS` and `type Prefs`: every name in the contract's table, plus the old `autoShare: false` until the new Finish lands. Enums as unions, `defaultRest: 120`.
- `ON_SERVER`: `units weekStart analysisWindow suggestedWorkouts biggerDiscoveryPosts autoShare haptics sfx restAlert`. The server drops every other name without saying so.
- `prefsOf(user, phone): Prefs`: defaults, then `notifyWorkout` from `user.remindWorkouts !== false`, then `user.preferences` (a JSON **string**, sometimes an object), then `phone`. A value of the wrong type, off its list, or a `defaultRest` outside 15 to 600 is left out, one by one. Broken JSON gives the defaults.
- `__selfcheck()`: no user; string and object; broken JSON; `units: 'stone'`; `haptics: 'yes'`; `defaultRest` 14, 15, 600, 601, `'90'`, `NaN`; `remindWorkouts: false`; `phone` wins; a name nobody knows is dropped.

### `lib/feedback.ts` and `lib/prefs.ts` (new)

- `getPrefs()` gives `prefsOf(readMine('reprush_user_v1', null), readMine('reprush_prefs_phone_v1', {}))` with not-yet-saved changes on top. Work it out once and keep it, together with `account()`; work it out again after `reprush:prefs`, `storage`, or another account. The cached person can hold a photo of 200 KB, and this is asked for on every row. The same object comes back while nothing changed.
- `cachePref(name, value)`: a name in `ON_SERVER` goes into the cached person, `notifyWorkout` into its `remindWorkouts`, the rest into `reprush_prefs_phone_v1`.
- `Prefs` stays exported from `feedback.ts`.

```ts
// lib/prefs.ts
usePrefs(): { prefs: Prefs; set<K extends keyof Prefs>(name: K, value: Prefs[K]): Promise<void> }
setPref(name, value): Promise<void>          // the same, outside React
bodyFigure(prefs, user?): 'man' | 'woman'    // 'auto': woman when sex is 'female', else man
```

- `usePrefs` is `useSyncExternalStore` on `reprush:prefs` and `storage`, with `DEFAULTS` for the server and the first render.
- `setPref`: shows the new value at once, then saves. Saves go one after another, so on, off, on ends on. When one fails and nobody changed that name since, the old value comes back. It rejects with `new Error(words)`: the server's `message` when it is a string; no answer: "No signal, so that didn't change. Try again when you're back online."; else "That didn't save. Try again."

`lib/api/profile.ts`: add `savePreference(name, value)`.

| Name | Does |
|---|---|
| in `ON_SERVER` | `api.patch('/profile', { preferences: { [name]: value } })` |
| `notifyWorkout` | `api.patch('/users/profile', { remindWorkouts: value })`: works today |
| the rest | `// SAMPLE: PATCH /profile { preferences }, for the names the server doesn't know yet`, answers `sample({ ok: true }, 0)` from `lib/sample` |

`cachePref` has stored the last kind on this phone by then. **This is the one sample that outlives a reload**, because a switch that forgets is worse than none.

`lib/units.ts`, `useUnits`: also listen to `reprush:prefs`. No new import there: `kit-game.mjs` runs this file in Node.

### `lib/log-out.ts` (new): `useLogOut(): () => Promise<void>`

Counts `pendingCount()` and `syncState().refused`, then asks with `ask()`, `danger: true` on the first three. When more than one row fits, the lowest one wins:

| When | Title, body, buttons |
|---|---|
| nothing waits | "Off already?" / "Everything's saved. Log back in and it'll all be here." / yes "Log out", no "Stay". Pose `wave` |
| a workout is running, nothing waits | "You're mid-workout" / "It stays on this phone until you log back in." / yes "Log out", no "Stay" |
| only refused ones | "2 changes couldn't be saved" / "They stay on this phone until you log back in." / yes "Log out", no "Stay" |
| something waits | "3 changes haven't been sent" / "They're only on this phone. Send them first, or they wait here until you log back in." / yes "Send them first", third "Log out anyway", no "Stay". Pose `face-shock` |

- "1 change hasn't been sent", "1 change couldn't be saved" / "It stays …".
- "Send them first": `flushOutbox()`. Nothing left: log out. Something left: `toast("They didn't go through. Check your signal and try again.", { bad: true })`, still logged in. When `syncState().needsLogin`: go to `/login?again=1` instead.
- After `logout()`: `window.location.replace('/welcome')`, a full load, so nothing of this person stays in memory.
- A second tap while it is busy does nothing.

Use it in `profile/settings.tsx` 418–423, `components/layout/sidebar.tsx` 28–31 and `app/admin/page.tsx` 76, in place of `logout` and the `router.replace`. In `settings.tsx` the function `set` (89–98) calls `setPref`, and on failure puts its own state back and shows `toast(e.message, { bad: true })`.

### `components/account/account-watch.tsx` (new)

Draws nothing. Put `<AccountWatch />` after `<OutboxSync />` in `app/layout.tsx`.

- **"Is this yours?"** When `user` is there, `canSend()`, the path is not under `/workout/`, `/admin` or `/welcome`, and `unclaimedWork()` gives something, ask once per page: title "Is this yours?", body "Leg day, 14 sets, never sent. It was on this phone before you logged in." (no title: "A workout"; no sets: "Leg day, never sent. …"). yes "Yes, it's mine": `answerUnclaimed(true)`, then reload. third "Not mine": `answerUnclaimed(false)`. no "Ask me later": nothing, so a tap outside never decides it.
- **Phone full.** On `STORAGE_FULL`, wait one turn (`setTimeout 0`), since the queue marks it after the event. When `syncState().full`: the first time `ask({ pose: 'face-shock', title: 'Your phone is full', body: "Your last changes are only safe while RepRush stays open. Free some space, or send them now.", yes: 'Send now', no: 'OK' })`, where yes is `flushOutbox()`. Later times a bad toast, at most once a minute: "Phone full. Keep RepRush open."
- **Storage switched off** (writing and removing `reprush_probe` throws even though it is tiny): one toast per page instead: "This browser won't let RepRush save on the phone. It works, but only with signal."
- Anything else that didn't fit was a saved answer. Say nothing.

### The kit's two stubs

- `kit/shell/saved.ts`: `readSaved` and `writeSaved` through `readMine` and `writeMine` with the name `reprush_load_v1/<key>`; nothing when `account()` is null. `loginGone()`: `account() !== null && !canSend()`. Where `useOnline()` subscribes, add the window event `NEEDS_LOGIN`.
- `kit/controls/recent.ts`: the same, under `reprush_recent/<recent>`.

## Edge cases

- **14** the question, then toasts. **104** its own words. **42** rules 1 to 3. **43** `useLogOut`. **44** names per account, rule 5, the full load, `disablePush`. **101** `useUnits` is live.
- No signal at the start: `/auth/me` fails, the cached person opens the app, token or no token.
- Another tab logs out or in: `account.ts` reloads this one.
- Old password wrong on `change-password`: 400 today, so nobody is thrown out.

## Prove it

`tools/checks/prefs.mjs`: turn `prefs-shape.ts` into JavaScript with `typescript` from `frontend/node_modules`, as `account-store.mjs` does, and run `__selfcheck`.

```bash
node tools/checks/prefs.mjs                                        # prefs ok
node tools/checks/account-store.mjs frontend/src/lib/account.ts    # accounts ok
grep -rnE "localStorage" frontend/src/app frontend/src/components  # only per-phone names are left: list them in your report
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

In Chrome at 390 px. **To let a login run out:** in DevTools, Application, delete the cookie `reprush_token`, then in the console `localStorage.reprush_token = localStorage.reprush_token.slice(0, -4) + 'xxxx'`.

Commit 1:
1. Log in as `test@reprush.test`, open Home, Ranks, Profile. Every private name in localStorage ends in `:<id>`.
2. Block `/api/*` in the Network panel, reload `/home`: it opens with the last data. Unblock.
3. Start a workout, let the login run out, log two sets, reload: still in the workout, sets there, nothing sent. Finish, open Home: `/login?again=1&next=%2Fhome`. Log in: Home, and the sets reach `GET /workouts/sessions/<id>`.
4. The same, but log in as `maya@reprush.test`: no bar, no sets, none of the first person's numbers, and no request carries the first person's sets. Log in as `test` again: they are sent.
5. Start a rest, reload: it goes on.

Commit 2:
6. Settings, Units, Imperial: open Home and Ranks, pounds without a reload. Offline, change it: it springs back, with the message.
7. In a throwaway button on the kit page (don't commit it): `setPref('lessMotion', true)`: `<html>` gets `calm`; reload: still there. As `maya`: off.
8. Offline, log a set, Log out: "1 change hasn't been sent". Send: the message, still logged in. Online, Send: logged out, on Welcome, and the set is on the server.
9. Logged out, put in `localStorage.reprush_outbox_v1`: `[{"id":"s1","kind":"startSession","workoutType":"Leg day","tempSessionId":-5}]`, reload, log in: "Is this yours?". Esc, reload: asked again. "Not mine", reload: not asked.
10. Fill the phone: `for (let s = 'x'.repeat(1e6), i = 0; s.length > 9;) { try { localStorage['fill' + i++] = s } catch { s = s.slice(s.length / 2) } }`, block `/api/*`, log a set: the question. Unblock, "Send now": the set is on the server. Remove the `fill` names.
11. No console errors. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

**Not provable here:** the Clerk trade after a run-out login, because no copy has Clerk. Write in your report which lines of `clerk-gate.tsx` you followed to be sure that `user` is null on `/login`.

## Not in this piece

The login page and its words for `?again=1` (C). The settings screens, delete, export and notification screens (A, Phase 2). The tracker's old switches moving into the preferences (B). Settings that follow the person to another phone: that needs the server, and until then the phone-only ones also go at log out. Any file in `backend/`.

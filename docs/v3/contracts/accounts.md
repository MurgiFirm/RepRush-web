# Contract: accounts on one phone

Whose queue, cache and drafts are whose. Squad A owns it. B owns the queue entry shape and the flush rules (`workout.md`, "Core changes"); the two sets of edits below touch different lines and go in together.

**Code, ready to copy:** `contracts/code/account.ts` → `frontend/src/lib/account.ts` (it already has the edits `workout.md` asks for). `contracts/code/account-store.mjs` → `tools/checks/account-store.mjs`. The check passes today: 12 drills, including a full phone, blocked storage, a rollback, another tab and an unknown owner.

## The rule

Two facts, kept apart. The **account** is whose data this page reads and writes. The **login** is the token. The account comes out of the token (`sub`), so they cannot be mixed up, and it outlives the token.

| Event | Account | Token | Queue and running workout | Other private data | Service worker answers |
|---|---|---|---|---|---|
| Log in, same person | same | new | sent at once | kept | kept |
| Login expires (401) | **stays** | gone | keeps filling, not sent | kept | kept |
| Log in as someone else | new | new | the first person's stay under their id, unsent and unseen | first person's removed | removed |
| Log out | gone | gone | kept only if something is unsent or a workout is running | removed | removed |
| Account deleted | gone | gone | removed | removed | removed |
| Another tab changes account | this page keeps its own, cannot send, reloads | | | | |

**A queue is never sent as someone else.** Three locks: the queue is read from `<name>:<account>`; the flush needs `canSend()` before every entry; and the API client refuses any queued write whose token is not the account's, in the same step that attaches the token.

## Names

Stored as `<name>:<account id>`. Shapes do not change. `reprush_op_v2/<op id>` and `reprush_refused_v1/<op id>` (B's queue, one name per write), `reprush_outbox_v1` (the queue before v3, split up by `core.ts`), `reprush_session_cache_v1`, `reprush_id_map_v1`, `reprush_active_session_v1`, `reprush_rest_v1`, `reprush_user_v1` (the cached `/auth/me`), `reprush_calc_history_v1`, `reprush_tracker_settings_v1`, `reprush_working_copy_v1/<session>` (B's live workout), and `reprush_load_v1/<key>` for `useLoad`. Per phone, no account: token, account, theme, referral code, exercise catalog.

**Everyone:** store private things with `readMine(name, fallback)`, `writeMine(name, value)` and `dropMine(name)` from `@/lib/account`. `namesMine(prefix)` lists what is stored under a prefix. Never `localStorage` directly. After a wait, check `sameAccount()` before storing.

## Old un-named keys

- **Logged in when the update lands** (almost everyone): they move to that account on the first read, before any flush can run. The old app would have sent them as that person, so this is no worse, and the server still refuses sets for a workout that is not theirs.
- **Not logged in:** nothing on the phone says who wrote them. They wait under `<name>:unclaimed`, never sent. After the next login the app asks "Is this yours? Leg day, 14 sets, never sent." Yes moves them in. No leaves them for the next person and does not ask this one again. Uses `unclaimedWork()` and `answerUnclaimed(mine)`.
- **Rolled back and updated again:** old and new copies are joined by entry id.
- **Full phone:** if two copies do not fit, the old one is released first and put back if that fails.

`writeMine` keeps what does not fit in memory, returns `false` and fires `STORAGE_FULL`, so nothing is dropped while the app is open. The shell shows the warning (case 14, 104).

## `lib/offline/core.ts`

Squad B's `code/offline-core.ts` already has the account rules in it and is the merged file: use it as it stands. What each line does for accounts is in `code/offline-core-accounts.patch.md`. `offline/workout.ts` comes from `code/offline-workout.ts`, also complete.

## Edits to the files around it

```ts
// lib/active-session.ts — import { dropMine, readMine, writeMine } from './account'
export const getActiveSession = (): ActiveSession | null => readMine<ActiveSession | null>(KEY, null);
export function setActiveSession(s: ActiveSession | null) {
  if (typeof window === 'undefined') return;
  if (s) writeMine(KEY, s); else dropMine(KEY);
  window.dispatchEvent(new Event(EVENT));
}

// lib/offline/social.ts — import removeOps in place of getQueue and setQueue
  // One that was already sent stays: the server may have it, and this one goes after it.
  removeOps<ReactOp & { tries?: number }>((op) => op.kind === 'react' && op.sessionId === sessionId && !op.tries);

// lib/offline/index.ts — the core line becomes
export { dropRefused, flushOutbox, getRefused, pendingCount, resolveSessionId, retryRefused, startAutoSync, subscribe, syncState } from './core';
export type { RefusedOp } from './core';

// lib/token.ts — whole file. Every way of logging in already calls setToken.
/** Kept so old imports work. The code and the reasons are in `account.ts`. */
export { getToken, setToken, expireToken as clearToken } from './account';

// lib/api/client.ts — import { canSend, expireToken, getToken } from '../account'; import { getActiveSession } from '../active-session'
// `isPublicRoute` gets `export`. Below it, new:
/** The login ran out: ask for it, then come back here. Never pulls anyone out of a running workout. */
export function askForLogin() {
  const { pathname, search } = window.location;
  if (isPublicRoute(pathname) || pathname.startsWith('/workout/') || getActiveSession()) return;
  window.location.href = `/login?again=1&next=${encodeURIComponent(pathname + search)}`;
}
// request interceptor, before the token is attached:
    if (config.headers?.['X-Idempotency-Key'] && !canSend()) return Promise.reject(new Error('its owner is not logged in'));
// response interceptor, replacing the 401 line:
    if (err.response?.status === 401 && typeof window !== 'undefined' && !isPublicRoute(window.location.pathname)) {
      // A late 401 for an older login must not end the new one.
      if (err.config?.headers?.Authorization === `Bearer ${getToken()}`) expireToken();
      // Logging out with a login that has run out is still just logging out.
      if (!err.config?.url?.startsWith('/auth/logout')) askForLogin();
    }
```

A 401 now means "the login ran out" and nothing else. A wrong password on a signed-in screen must answer 400.

## What the screens see

`useOnline().needsLogin` is true when the account is known and the login is gone. `useAuth().user` is whose data this is: it stays when the login runs out, so a running workout carries on, and it is null on public pages then, so `/login` works. Log out only through `useLogOut()` from `lib/log-out.ts`: it counts what is unsent and offers "Send them first" (case 43). `logout()` itself asks nothing. `/login?again=1` shows "Quick check. Still you?".

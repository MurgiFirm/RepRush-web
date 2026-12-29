# F-A6: catching up, and a new version

**Needs:** F-A1, P1-A6, and squad B's queue (P1-B4) and `RefusedSheet` (F-B4) for one row. `skipWaiting: false` in `next.config.js` **from the Director, in the same merge as this piece**: without this piece nobody would ever get an update; without the flag this piece never shows. **Beside:** F-A2 to F-A5, F-A7. Frontend only.

**Goal.** After a day in a basement gym you can see your sets go out, and leave whenever you like. A new version never interrupts a workout or eats something you were typing.

**Screens:** `syncing`, `update`; the small lines for "waiting" and "refused"; a check that `unsaved changes` holds everywhere.

## Read first

- `frontend/src/lib/offline/core.ts`: `syncState`, `subscribe`, `flushOutbox`. `lib/active-session.ts`. `components/pwa/` or wherever `OutboxSync` lives.
- `frontend/node_modules/next-pwa/index.js` 30–60 and `register.js`: `register: true` makes `window.workbox`.
- `docs/v3/contracts/kit.md`: `OfflineLine`, `useUnsavedGuard`. `docs/v3/EDGE-CASES.md` 14, 86.
- The look: `screens-c.js` 188, 189; `preview/edge-cases.png`.

## Build

### `components/account/syncing.tsx`

`<Syncing />` beside `<AccountWatch />` in `app/layout.tsx`. The decision is a pure `syncView(s): 'none' | 'line' | 'sheet'` with a selfcheck.

- It starts watching when the `online` event fires, or on app start with something waiting. It remembers `total = pending` then; when more is added, `total` grows with it. `done = total - pending`, never less than before.
- More than 5 and still more than 5 after 1 s → `sheet`. Most queues are gone within a second, and a flash is worse than nothing. Else `line`.
- Never the sheet during a workout, on `/workout/*`, `/login`, `/welcome`, `/admin`, or over an open kit sheet: `line`.
- The sheet, full height: `Rep run` 280, "Catching up.", "Sending 14 sets from while you were offline.", `Progress` `done`, "9 of 14", `line` **Keep going**, which closes it; sending goes on. "Sets" only when every waiting write is a set; else "14 changes".
- All gone: the bar fills, "All caught up.", closes by itself after 1.2 s. Closed earlier: a toast "All 14 sent."
- Signal lost halfway, or nothing moves for 15 s: "Stuck at 9 of 14. The rest stays on this phone and tries again by itself.", **Okay**. Never "failed": nothing is lost.
- Once per reconnect. Closed is closed until the next `online`.

### The kit's `OfflineLine`

A3 built its lines: offline, waiting, sending, `needsLogin`. Keep those words. Add one, before all others:

| When | Line | Tap |
|---|---|---|
| `syncState().refused > 0` | "2 sets couldn’t be saved." ("1 change couldn’t be saved." when one of them isn't a set) | B's `RefusedSheet` |

- "Sending 3 changes…" shows only when something has waited for 10 s, so it doesn't flash after every set.
- The kit may not import from `components/workout`. So `OfflineLine` calls an optional handler from `components/kit/shell/line-taps.ts` (`setRefusedOpener(fn)`), which `<Syncing />` fills in with one that opens `RefusedSheet`. Without F-B4 in your copy: the line shows and isn't a button.
- `aria-live="polite"`, and the text changes at most every 2 s.

### `lib/update.ts` and `components/account/update-ask.tsx`

- `register.js` gives `window.workbox`. Listen for `waiting` on it; also look once at start at `(await navigator.serviceWorker.getRegistration())?.waiting`, because the new worker may have been waiting since yesterday. First install (`!navigator.serviceWorker.controller`): nothing to say.
- Ask for updates again when the app comes to the front after more than an hour: `registration.update()`, errors ignored. An installed app can stay open for days.
- `mayUpdate(s): boolean`, pure, with a selfcheck. All of these: no active workout; not on `/workout/session|start|finish|summary`, `/welcome`, `/login`, `/sign-up`; no unsaved form (below); no focused text field with something in it; nothing open over the page; `syncState().full` is false (a full phone keeps changes only in memory, and a reload would lose them).
- Not now: look again on every page change and when a workout ends. No line, no badge meanwhile.
- `Sheet`: `Rep flex` 320, "I got stronger.", "There’s a new version of RepRush. It takes two seconds.", **Update**, `line` **Later**. The design's second button, "After my workout", would be a lie: the sheet never shows during one. Later: not again for 24 h (`localStorage` `reprush_update_later`), or until an even newer worker waits.
- **Update**: `busy`; listen for `controllerchange`, then `window.location.reload()` once (a module flag, or two tabs reload each other in circles); `workbox.messageSkipWaiting()`. No `controllerchange` in 5 s: reload anyway.
- **The other open tabs** also get `controllerchange`. There `mayUpdate` decides: yes: reload. No: do nothing, keep working; the next page change loads fresh. They run old code against a new worker until then, and `error.tsx` (F-A1) handles a missing file.
- After the reload `sessionStorage` `reprush_updated` gives one toast: "Updated. What’s new is in Settings, under About." Without F-A5 in your copy: "Updated."

next-pwa's own `/_next/static` cache is content-hashed, so an old page can still load its old files. Don't empty caches here.

### Unsaved changes

`useUnsavedGuard` (P1-A3) already asks "Leave without saving?". Two additions in its file:

- `hasUnsaved(): boolean`, true while any mounted guard is dirty: `mayUpdate` needs it.
- **Go through every form that is in your copy** and note which one has no guard and no draft of its own: `grep -rln "TextField\|Stepper\|Ruler" frontend/src/app frontend/src/components --include=*.tsx`. Yours you fix. Others' go in your report as "page, field, lost on back".

## Edge cases

**2, 3, 8** nothing here writes to the queue. **14** full storage is P1-A6's question; the update waits. **24** not over a workout. **42** `needsLogin` line. **86** `update`. **92** Update once. **94** the guard. **99** `Rep` still, bar without spring. **100** progress has a text value.

## Prove it

`node tools/checks/sync-update.mjs` runs both selfchecks: 3, 5, 6 waiting; a workout running; growing total; refused; each reason of `mayUpdate` alone.

Sync, with `node tools/stack.mjs up <your copy>`, 390 px:

1. DevTools Offline, log 8 sets in a workout, finish. Home: "Offline. 10 changes will send later." Online with the network at "Slow 4G": the sheet, the number climbs, closes. The history has all 8 sets once.
2. The same with 3: only the line. Offline again halfway: "Stuck at …", then it finishes when you are back.
3. Close the sheet at once: toast at the end.

Update, needs a production build, because the worker is off in dev: `NEXT_PUBLIC_BUILD_ID=a npm run build && npx next start -p <port>`, open Home, wait for the worker (Application → Service workers). Stop, build with `=b`, start:

4. Reload once: the sheet. Later: gone; reload: still gone. Delete `reprush_update_later`, reload: back. Update: one reload, the toast, the new worker is active.
5. Build `=c`. Start a workout: nothing. Finish: the sheet on Home. Type in Feedback: nothing; clear it and go on: the sheet.
6. Two tabs, one in a running workout: Update in the other: the workout stays as it is, no sets lost.
7. `bash tools/check.sh`: ALL CHECKS PASS.

**Beware:** a service worker stays on that port. Unregister it at the end or the next coder sees your old build.

## Not in this piece

The rules for sending (B). The full-phone question (P1-A6). `next.config.js` (the Director's).

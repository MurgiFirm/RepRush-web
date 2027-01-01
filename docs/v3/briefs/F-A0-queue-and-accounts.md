# F-A0: the new offline queue, and one queue per account

**Frontend only.** Three engineers wrote and tested the code; you put it together so the running app never loses a workout, then prove it. This is the most dangerous piece of the build: read before you type.

## Read first

- `docs/v3/contracts/accounts.md`, whole. `docs/v3/contracts/workout.md`, "Part 2: Core changes", except everything under `backend/`.
- `docs/v3/briefs/P1-A6-accounts-and-preferences.md`: **commit 1 only**.
- `docs/v3/contracts/code/`: `account.ts`, `offline-core.ts`, `offline-workout.ts`, `account-store.mjs`, `outbox-core.mjs`, `outbox-workout.mjs`.

## Build

1. The files and edits listed in `accounts.md` and `workout.md` part 2, frontend only. `code/account.ts` already has the edits `workout.md` asks for: check that, don't apply them twice.
2. Commit 1 of `P1-A6`, in the same branch straight after.
3. Delete `tools/checks/offline-split.mjs` and `tools/checks/fixtures/offline-old.ts`: the behaviour changes on purpose.

You may edit `lib/offline/core.ts`, `lib/offline/index.ts` and `lib/api/client.ts` for this piece. **Nothing in `backend/`.** Where two documents disagree, `accounts.md` wins about accounts and `workout.md` about the queue; report it.

## Edge cases

3, 4, 14, 19, 42, 43, 44, 104.

## Prove it

```bash
node tools/checks/account-store.mjs
node tools/checks/outbox-core.mjs
node tools/checks/outbox-workout.mjs
bash tools/check.sh quick
```

Then in the running app (old screens), on your own ports, with a real browser through `playwright-core` if `tools/robot/node_modules` has it, else by hand with the Chrome already installed:

1. **Upgrade.** Build a pre-v3 phone: put a queue of a start, three sets and a finish into the old key `reprush_outbox_v1` with the shapes from `git show c9ba4ce:frontend/src/lib/offline.ts`, plus the token, and load the app. All of it reaches the server once.
2. Start a workout with the network off, log three sets, finish, reload while still off, then go online: one finished workout with three sets.
3. Log a set, swap the token for a broken one, log another set: nothing is lost, and after logging in again both are on the server.
4. Two accounts: leave unsent sets as Maya, log in as Arif. Arif sees and sends nothing of Maya's. Log in as Maya again: her sets go.
5. `/login`, `/home`, `/workout`, `/ranks`, `/friends`, `/profile`, `/admin` all open as before, with no console errors.

Then `bash tools/check.sh`.

## Not in this piece

Commit 2 of `P1-A6`. The saved working copy (`F-B0`). Any new screen.

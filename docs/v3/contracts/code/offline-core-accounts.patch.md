# Accounts on top of squad B's outbox

**No patch is needed. `offline-core.ts` is the merged file.** Its own drills and mine pass together against `account.ts` (commands below).

`account.ts` did need two changes to fit, made on 28 December. Take the current version, not an earlier copy:

1. `namesMine(prefix)`, which B's queue lists its writes with.
2. **Logging out would have deleted an unsent workout.** It looked for the old one-array queue only. It now keeps every `reprush_op_v2/…` and `reprush_refused_v1/…` entry for its owner, and removes them only when the account is deleted.

## Where the account rules sit in `offline-core.ts`

| Rule | Line of code |
|---|---|
| Read and write under this account's name | `read`, `write`, `namesMine`, `dropMine` from `../account` |
| No login, no sending | `!canSend()` in `flushOutbox`, and in the loop's condition before every op |
| Someone else logged in during a send | `if (!same()) return` after `handler.send`, and first in its `catch`: the op stays with its owner |
| No follow-up reads into the wrong account | `if (!same()) break` in the follow-up loop |
| 401 keeps the op | `judge` returns `'wait'`; `client.ts` has called `expireToken()` |
| The screens can say so | `syncState().needsLogin` |

The API client is the last lock: it refuses a queued write when `canSend()` is false, in the same step that attaches the token (`accounts.md`).

## Apply together, in one commit

| From `contracts/code/` | To |
|---|---|
| `account.ts` | `frontend/src/lib/account.ts` |
| `offline-core.ts`, `offline-workout.ts` | `frontend/src/lib/offline/core.ts`, `workout.ts` |
| `account-store.mjs`, `outbox-core.mjs`, `outbox-workout.mjs` | `tools/checks/` |

With them, from "Edits to the files around it" in `accounts.md`: `token.ts`, `active-session.ts`, `client.ts`, `offline/social.ts` and `offline/index.ts`. The whole set passes the type check together. Then:

- `setQueue` is gone from `core.ts`. `offline/social.ts` still uses it today, which is why it is in the list above. Nothing else does.
- `tools/checks/offline-split.mjs` and `fixtures/offline-old.ts` compare stored names with the old single file. They have done their job: delete both.
- After every login, call `flushOutbox()`. P1-A6 does it in `auth-context.tsx`. Until then the 30-second timer sends the queue.

```bash
node tools/checks/account-store.mjs frontend/src/lib/account.ts   # accounts ok
node tools/checks/outbox-core.mjs                                 # outbox ok
node tools/checks/outbox-workout.mjs                              # outbox workout ok
bash tools/check.sh quick
```

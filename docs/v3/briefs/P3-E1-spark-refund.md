# P3-E1: Spark that can't be paid twice, and refunds for old themes

**After:** the new themes exist. **Ships in the same merge as the new store**, because from that moment old themes are gone.

**Goal.** Every gain and spend of Spark leaves one row that can exist only once. Whoever bought an old theme gets its price back, once, without doing anything.

## How it works today, read in the code

- `users.currency` is a stored number, **not** worked out. `reward_claims` has one row per reward taken, unique on `(userId, key)`. Purchases leave no row; only `users.cosmetics` shows them.
- `claim`, `awardPendingSessions` and `buy` each read the balance, then write a new total (`gamification.service.ts` 319 and 367, `store.service.ts` `buy`, and `claimPackage`). 14 at once came out right on this computer, so no error was seen, but nothing prevents one: a write between the read and the write would be lost.
- Database transactions are no answer. All requests share one sql.js connection, so a rollback would also undo somebody else's set.

## Design

**`gamification/spark.service.ts`** in its own `SparkModule` (users and claims only, so profile, routines and gamification can import it).

```ts
credit(userId, key, amount, xp = 0): Promise<boolean>          // false: already paid
spend(userId, key, price): Promise<'ok' | 'already' | 'poor'>
```

- `credit`: insert the claim row. Unique index refuses → `false`. Then **one** statement: `SET currency = COALESCE(currency, 0) + ?`. Not `increment()`: the column can be null, and null plus 50 is null.
- `spend`: insert `key` with `currency: -price`. Refused → `'already'`. Then one statement: `… SET currency = currency - ? WHERE id = ? AND COALESCE(currency, 0) >= ?`. No row changed → delete the claim row → `'poor'`.
- Only a unique-index error means "already"; anything else is thrown.
- `ponytail:` a crash between the two statements loses that one payment. It is never doubled.
- Replace all four read-then-write places. Purchase keys are `buy:<cosmetic id>`; packages `buy:package.<id>`.
- Imported workouts pay nothing: session pay skips rows with `importId` set (`contracts/entities-a.md`).
- Readers of claims must allow the new rows. Checked: XP adds `xp` (0 here), the quest medal counts `quest:` only, session pay looks at `session:` only.

**Refund.** In `cosmetics.ts`:

```ts
/** Old themes that are gone, with what they cost. Prices never changed after bd6b79f. Never edit or remove a line: it is the refund table. */
export const RETIRED_THEMES: Record<string, number>     // the 18 paid `theme.*` ids of today: 125 to 500
export function refundsDue(cosmetics: string[], claimed: Set<string>): { key: string; amount: number }[]   // key `refund:<id>`
```

- **Trigger:** the next read. `GET /gamification/me`, `GET /profile/store` and `buy` first call `settleRefunds(userId)`, as session Spark is paid today. No job to run, works for someone who returns next year.
- **Once:** the key is unique per person for good, so two phones, a retry or a restart pay once.
- `users.cosmetics` is **not** changed: it is the proof of purchase, and an older version of the app still works with it. `ownedCosmetics()` leaves retired ids out. They are not in `COSMETICS`, so nobody can buy one again to be refunded again.
- New themes use new ids (`theme.ink`, `theme.chalk`, …). A new id must never equal a retired one; self-check it. Ids, names and prices are in A's `contracts/settings.md`. `theme.night-gym` also needs level 13: `buy` checks it before `spend` and answers 409 `level_too_low` with `{ level: 13 }`. The old free ids `theme.dark` and `theme.light` were free: no refund.
- Titles, borders and banners stay owned and usable.
- Told once, from the same rows: notification type `refund`, id `refund:<day>`, "Your old themes are Spark now", "1,000 Spark back for 2 themes.", to `/profile/store`.

**Buying.** `POST /profile/store/buy` answers 200 with the store, 409 `already_yours` "Already yours", or 409 `not_enough_spark` with `{ currency, price }`, the real balance. Add the id to `users.cosmetics` after `ok`; `ownedCosmetics` also counts `buy:` rows, so two different purchases at once can't lose one.

## Edge cases

**77** `already`. **78** the condition in the update, and the balance in the refusal. **79** the refund. **20** deleting a workout leaves `session:<id>` rows, and SQLite never reuses the id (`AUTOINCREMENT`).

## Prove it

Self-check `refundsDue`: none, two, a repeated id, one already paid, a free old theme. `tools/checks/e-spark.mjs` on a person who owns two old themes (ask the Director to give Arif `theme.neon` and `theme.retro` in the sample data, 700 Spark): ten `GET /gamification/me` at once → balance up by exactly 700; restart the backend, ask again → the same. Buy one item ten times at once → one charge. Claim everything and buy four things at once → `end = start + claimed − spent`. A null balance plus 50 is 50.

## Not in this piece

The look of the store, new themes' colours (A), titles that are earned.

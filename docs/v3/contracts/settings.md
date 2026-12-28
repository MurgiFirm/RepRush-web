# Contract: settings, pushes, account data

Squad A owns this. Defaults on the server: `backend/src/profile/preferences.ts` (made by P1-E0, then A's). Mirror on the phone: `frontend/src/lib/feedback.ts`. Pieces: P1-A5 (server), P1-A6 (phone). **The server half is parked; see the next section for what works today.**

## Until the server is unparked

| Part | Today |
|---|---|
| `units weekStart analysisWindow suggestedWorkouts biggerDiscoveryPosts haptics sfx restAlert` | saved on the server |
| `notifyWorkout` | saved, through `users.remindWorkouts` |
| every other preference | works at once and after a reload, on this phone and for this account only; gone at log out. Kept in `reprush_prefs_phone_v1`. When the server learns them, the phone sends that record once and drops it |
| Pushes | the old 17:00 and 20:00 reminders only. The other `notify…` switches are kept and change nothing yet |
| Everything under "Account data" | not there: sample answers from `lib/api`, marked `// SAMPLE:`. Deleting must say it did **not** happen, never pretend |

Screens don't need to know any of this: `usePrefs()` is the same before and after.

## Preferences

One JSON object in `users.preferences`. Written with `PATCH /profile { preferences: { <name>: <value> } }`, one or more names at a time. Unknown names, wrong types and values off the list are dropped, so send only what is below.

| Name | Values, **default** | Read by |
|---|---|---|
| `units` | **`metric`** `imperial` | `useFormat()`; the push and share words (E, B) |
| `weekStart` | **`monday`** `sunday` | `Week`, calendar, totals (E), Rank stats (D) |
| `analysisWindow` | **`rolling`** `calendar` | totals (E) |
| `bodyMap` | **`auto`** `man` `woman` | `BodyMap` (D), through `bodyFigure()` |
| `lessMotion` | **false** | the kit; `useReducedMotion()` is also true when the phone asks |
| `haptics`, `sfx`, `restAlert` | **true** | `feel()`, `sfx()`, the rest timer (B) |
| `suggestedWorkouts` | **true** | Home (D) |
| `biggerDiscoveryPosts` | **false** | feed (E) |
| `postWorkouts` | **true** | Finish (B): starts "Who can see it" on Friends, or on "Only me" when off |
| `privateProfile`, `hideBodyweight`, `showTrainingNow`, `allowTags` | **false, true, true, true** | E, see `social.md`. `hideBodyweight` also by Finish (B) |
| `notifyWorkout`, `notifyStreak`, `notifyRank`, `notifyPassed` | **true** | the push sender, below |
| `notifySocial`, `notifyNews` | **false** | the push sender |
| `autoRest`, `nextAdvancesSet`, `showRankStrip` | **true** | live workout (B) |
| `defaultRest` | 15 to 600 seconds, **120** | live workout, builder (B) |
| `copyLastNumbers` | **false** | builder (B) |
| `effort` | **`rir`** `rpe` `off` | live workout (B) |
| `distance` | **`km`** `mi` | live workout, history (B, E) |

- `autoShare` stays in old accounts and is read by nothing once B's Finish lands.
- B: the tracker's three old switches live on the phone in `reprush_tracker_settings_v1`. Copy them once into the preferences, then drop the key.
- `notifyWorkout` with no stored value follows the old column `users.remindWorkouts`. `preferencesOf(user)` does that; nobody else needs to know.
- The creatine reminder follows `users.remindSupplements` until D's supplements page replaces it.

```ts
// backend/src/profile/preferences.ts, pure
preferencesOf(user: User): Preferences
mergePreferences(user: User, sent: Record<string, unknown>): string     // the JSON to store

// frontend/src/lib/prefs.ts
usePrefs(): { prefs: Prefs; set<K extends keyof Prefs>(name: K, value: Prefs[K]): Promise<void> }
   // applies at once everywhere; on failure it puts the old value back and rejects with words to show, so <Switch onChange> just works
bodyFigure(prefs: Prefs, user?: { sex?: string | null } | null): 'man' | 'woman'     // auto: woman when sex is 'female'
// frontend/src/lib/feedback.ts, unchanged for callers
getPrefs(): Prefs          // outside React, or in an event
```

## Theme

Kept on the phone only, under `reprush.theme`, because it must be known before the first paint. It is not a preference and does not follow the account.

| Stored | Looks like | |
|---|---|---|
| `ink` | near-black | free, default |
| `chalk` | light | free |
| `auto` | Ink or Chalk, follows the phone while the app is open | free |
| `iron` `ember` `pool` `matcha` `night-gym` | dark, their own colours | store: 300, 300, 450, 450, 600 Spark. `night-gym` also needs level 13 |
| anything else, or nothing | Ink (case 80) | |

`<html>` gets `data-skin="<ink, chalk or the store name>"`, and the class `light` for Chalk. The boot script in `<head>` sets both, so nothing flashes.

```ts
// frontend/src/lib/theme-context.tsx
useTheme(): { themeId: string; setThemeId: (id: string) => void }      // same names as today
// frontend/src/lib/skins.ts
SKINS: { id: string; name: string; note: string; free: boolean; light: boolean; swatch: { page: string; surface: string; rush: string } }[]
```

**E:** store ids are `theme.iron`, `theme.ember` and so on, kind `theme`, names Iron, Ember, Pool, Matcha, Night Gym. The colours stay in the kit. Old theme ids are refunded in P3-E1. The Theme page (A, Phase 2) offers only owned ones, from `GET /profile/store`.

## Pushes

Every push goes through one function, and it alone checks the switches. `PushModule` is global: inject `PushService`, import nothing.

```ts
// backend/src/push/push.service.ts. It knows no feature, so any service may inject it
notify(userId: number, m: { type: PushType; title: string; body?: string; href: string; tag?: string }): Promise<boolean>
   // false when switched off, not subscribed, not activated, or push is not set up. Never throws and never blocks the caller for long: don't await it inside a write
type PushType = 'request'|'accepted'|'reaction'|'comment'|'tag'|'routine'      // notifySocial
              | 'passed'       // notifyPassed
              | 'streak'       // notifyStreak
              | 'slipping'     // notifyRank
              | 'workout'      // notifyWorkout
              | 'news'         // notifyNews
              | 'supplements'  // users.remindSupplements
              | 'trained' | 'quests' | 'test'                                  // no switch: the caller has already decided
```

- `tag` replaces an earlier push with the same tag on the phone. Default: the type.
- Who sends: `reminders.service.ts` (A) sends `workout` at 17:00 and `supplements` at 20:00. E sends everything in its own table, **including `streak` and `slipping`**. Until E5 lands, A's 17:00 reminder still carries the streak wording; E5 deletes that branch, so nobody gets two.
- 17:00 and 20:00 are in the person's own time zone once D's column and helper land. Until then, Dhaka, as today.
- Weights in a push use the person's `units` (case 101).
- Logging out removes this phone's subscription, so the next person does not see the last one's pushes.

## Account data

Errors are `{ statusCode, code, message }`, as in `account.md`. A 401 always means "log in again" and nothing else, because the app then ends the login.

```ts
POST /users/me/delete { confirm: 'DELETE'; password?: string; clerkToken?: string } → { ok: true }
   400 confirm_missing | 400 signin_needed | 400 password_wrong | 409 last_admin | 503 clerk_unreachable (nothing was deleted)
GET  /users/me/login-kind → { password: boolean; google: boolean }     // which proof to ask for, and which rows Account shows
GET  /export/everything   → application/json, attachment "reprush-<username>-2026-12-28.json"
GET  /export/sets         → text/csv, attachment, one row per set, in kg with the unit in the heading
DELETE /admin/users/:id   → as today, plus 409 last_admin and 409 yourself (case 87)
```

- Deletion removes every row that names the person, their feedback pictures and their Clerk user. What stays: a report they made, without their name.
- **Every squad:** a column that names a person and is not called `userId` must be added to `PERSON_COLUMNS` in `backend/src/users/person-data.ts`. `tools/checks/person-data.mjs` fails when one is missing.
- **C** adds `ClerkService.provesRecent(token: string, clerkUserId: string, minutes = 10): Promise<boolean>`: the token belongs to that Clerk user, who signed in within the last 10 minutes. The stand-in answers it too. And sets `users.passwordSetAt` when an account is made with a password.

## Import (parked; the phone's side is F-A7)

The phone reads the file, asks about unknown lifts and sends finished workouts. The server never sees the CSV.

```ts
POST /import/runs { source: 'strong'|'hevy'|'fitnotes'|'other'; fileName: string } → { id: number }
POST /import/runs/:id/part { part: number; workouts: ImportedWorkout[] }           // 50 at most. The same part twice changes nothing
   → { added: number; repeats: number }
GET  /import/runs/:id → { id; source; fileName; createdAt; undoneAt: string | null; workouts: number; sets: number; lifts: number }
POST /import/runs/:id/undo → the same, with undoneAt set        // twice is fine
ImportedWorkout = { day: string; time: string | null; minutes: number | null; title: string; notes: string | null
                    lifts: { exerciseId: string; sets: { kg: number; reps: number; warmup: boolean; rpe: number | null }[] }[] }
```

- `day` and `time` are the person's own clock; the server adds their zone. No time: 12:00.
- Repeats: same day, and set count and total weight within 1%. The phone checks too, but the server decides.
- `importId` is set, `privacy` is private, no XP, Spark, streak, quest, medal moment or push.

## Messages from an admin (parked; F-A9 writes them, F-E10 shows them as `news`)

```ts
GET    /admin/announcements → { id; title; body; href: string | null; createdAt; removedAt: string | null; author: string | null }[]     // newest first
POST   /admin/announcements { title: string; body: string; href?: string } → the row       // title 60, body 400, href starts with one "/"
DELETE /admin/announcements/:id → the row, with removedAt set                               // gone from every inbox; a push already sent stays
```

Not `POST /admin/announce`: that one sends the v2 email to everybody.

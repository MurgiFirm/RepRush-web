# P1-E0: split the profile folder by owner

**First piece of all. B, C and D wait for it.** Merge it before anyone else edits `backend/src/profile/`.

**Goal.** Cut `profile.service.ts` (1,263 lines) and `profile.controller.ts` into one file per owner, so four squads stop meeting in them. Nothing changes for a caller: same routes, same answers, same errors.

## Read first

- `backend/src/profile/profile.service.ts`, all of it. Line numbers below are at commit `c9ba4ce`.
- `backend/src/profile/profile.controller.ts` and `profile.module.ts`.
- `backend/src/common/date.util.ts`: `ymd` does exactly what the private `dayKey` in `profile.service.ts` line 30 does.

## Build

Move code, comments included. Don't rename, reword or improve anything. New files in `backend/src/profile/`:

| New file | Owner after this | Takes from `profile.service.ts` |
|---|---|---|
| `parse-json.ts` | E | `parseJson` (145–152), exported |
| `preferences.ts` | **A** | `DEFAULT_PREFERENCES`, `Preferences` (now exported), `PREF_ENUMS` (91–121). Plus the two functions below |
| `setup-answers.ts` | **C** | `EQUIPMENT` (exported), `SETUP_ENUMS`, `LIMITATIONS`, `pickList`, `inRange` (1180–1204), the block at 551–574 as `setupPatch(dto): Partial<User>`, and the setup lines of the self-check (1247–1253) in its own `__selfcheck()` |
| `routines.service.ts` | **B** | `RoutinesService`: lines 750–1143 (folders, sharing, packages, routines, own exercises) |
| `routines.controller.ts` | **B** | Every route under `routines`, `folders`, `shared`, `routine-packages`, `exercises`, and the package check in `onModuleInit` with `packagesSelfCheck`, `routineShapeSelfCheck`, `rotationSelfCheck` |
| `health.service.ts` | **D** | `HealthService`: `HEALTH_METRICS` (71–89) and 704–748. Use `ymd` in place of `dayKey` |
| `health.controller.ts` | **D** | The three `health` routes |
| `store.service.ts` | E | `StoreService`: 1145–1177, plus `ownedCosmetics(user)`, the body of `owned()` (177–179), exported as a function |
| `store.controller.ts` | E | The two `store` routes |

What stays in `profile.service.ts` (E): the Profile tab, editing, the public profile, statistics, `calendarStart`, `PROFILE_CARDS`, `equippedMedals` and their self-checks. `profile.controller.ts` keeps `me`, `PATCH`, `meta`, `statistics`, `u/:username`.

```ts
// preferences.ts
/** This person's preferences, with defaults for anything never set. Pure: safe to call from any module. */
export const preferencesOf = (user: User): Preferences => ({ ...DEFAULT_PREFERENCES, ...parseJson(user.preferences, {}) });
/** Merge what the client sent: unknown keys, wrong types and values off the list are dropped. Returns the JSON to store. */
export function mergePreferences(user: User, sent: Record<string, unknown>): string   // lines 537–548
```

Rules:

- All new controllers keep `@UseGuards(JwtAuthGuard)` and `@Controller('profile')`. No two routes overlap, so their order doesn't matter.
- `ProfileService.preferences()` and `owned()` go; their callers use the functions.
- `ProfileService` keeps only the repositories it still uses: users, sessions, sets, routines, user exercises, reactions, claims.
- In `update()`, `Object.assign(patch, setupPatch(dto))` goes where the moved block was.
- `ProfileModule` lists all the services and controllers, and exports `ProfileService`, `RoutinesService`, `HealthService`.
- `meta` still answers `{ cards, metrics }`; import `HEALTH_METRICS` from `health.service.ts`.
- Each new file gets a header: what it is, who owns it, and the one fact that breaks it. Examples: `preferences.ts`, "the allow-list is the shape: a key not named here is dropped. Mirrored in `frontend/src/lib/feedback.ts`". `routines.service.ts`, "`nextRoutineId` is shared with HomeService, so Home and the Workout tab name the same day".
- Fix comments that name the old place: `health-log.entity.ts` line 25 is Director-only, so report it instead.

Also write `tools/checks/e-lib.mjs`, used by every later squad E check:

```js
export const API = process.env.API ?? 'http://localhost:4151/api';
export const login = async (email) => …            // password TestRush@2025 → { token, user }
export const call = async (who, method, path, body, headers) => …   // who may be null → { status, body }
export const check = (ok, label) => …              // prints "ok" or "FAIL", remembers failures
export const done = () => …                        // prints the count, exits 1 on any failure
```

And `tools/checks/e-profile-split.mjs <save|compare> <file>`: logs in as `test@` and `maya@reprush.test`, calls every GET route of `/profile/*` (`me` with windows 7, 30, 180 and 365; `health` with all 12 metrics; `u/rushtester` signed out; `shared/DEVPPL`), then this round of writes as Maya, each undone after: create, share, unshare, default and delete a folder; save and delete a routine; create and delete an exercise; log and delete a waist entry; `PATCH` with preferences `{ units: 'imperial', junk: 1, haptics: 'no' }`, then `{ units: 'metric' }`; and these errors: buy an unknown item, claim an unknown package, open an unknown code, log an unknown metric, use the taken username `rushtester`. It stores `[route, status, body]` with `id`, `createdAt`, `updatedAt`, `shareCode`, `code` and `link` blanked.

## Prove it

```bash
node tools/stack.mjs up e --build && node tools/checks/e-profile-split.mjs save tools/robot/out/before.json   # BEFORE you change anything
# …make the change…
bash tools/check.sh quick
node tools/stack.mjs up e --build && node tools/checks/e-profile-split.mjs compare tools/robot/out/before.json   # "0 differences"
grep -c "" backend/src/profile/profile.service.ts      # under 700
node tools/stack.mjs down e && bash tools/check.sh     # ALL CHECKS PASS
```

Also count the routes: `grep -hE "@(Get|Post|Patch|Delete)\(" backend/src/profile/*.controller.ts | wc -l` gives 25, as it did before. The boot log still says every self-check passed.

## Not in this piece

No new preference, no bug fixes, no frontend change, no change to `social/`. If you see a bug, report it.

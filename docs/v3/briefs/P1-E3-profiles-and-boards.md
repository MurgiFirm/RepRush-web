# P1-E3: profiles, boards and "Training now"

**After:** P1-E0 and P1-E1. **Beside:** E2 and E4.

**Goal.** A profile shows each kind of visitor only what they may see. Boards stop leaking bodyweight and mask private and blocked people, and friends can see who is training.

## Read first

- `docs/v3/contracts/social.md` part 2, above all the table. `contracts/account.md`: `checkUsername`, `safeNext`.
- `backend/src/profile/profile.service.ts`: `header` 181, `globalPosition` 215, `publicProfile` 589. Line numbers from before E0.
- `backend/src/social/boards.service.ts` (old 693–784). `backend/src/leaderboard/leaderboard.service.ts` and `.controller.ts`.
- `backend/src/auth/jwt-auth.guard.ts`: a `@Public()` route never looks at the token, so `request.user` is empty even when signed in.
- `frontend/src/app/u/[username]/page.tsx`, `app/leaderboard/page.tsx` 85–105, `app/(tabs)/friends/page.tsx` 377–400.

Leaks found in the running app, signed out: `/profile/u/rushtester` returns the Spark balance, workouts for each of the last 26 weeks, minutes trained, the current streak (which says "trained today or yesterday") and the exact join time. Signed in, `/leaderboard/relative-strength` and `/wilks` return everyone's `weightKg`; `/progress-rate` returns everyone's weekly volume.

## Build

**1. `social/optional-jwt.guard.ts`.** `class OptionalJwtGuard extends AuthGuard('jwt')` with `handleRequest(_err, user) { return user || null; }`. On `u/:username` use `@Public()` **and** `@UseGuards(OptionalJwtGuard)`. A bad or old token means signed out, never 401.

**2. `profile/public-profile.service.ts`.** Takes `publicProfile` out of `ProfileService`. `ProfileModule` imports `PeopleModule`.

```ts
publicProfile(username: string, viewerId: number | null, as?: 'stranger'): Promise<PublicProfile>
interface PublicProfile {
  viewer: Relation; locked: boolean
  header: { id: number | null; name; username; avatarId; profileImage: string | null; bio: string | null; joinedAt: string | null; cosmetics; medals }
  bodyrank: { rank: Rank; predicted: boolean } | null
  standing: { position: number | null; of: number } | null
  levels: { level: number; records: number | null } | null
  workouts: number | null; streak: { current: number | null; best: number } | null
  daysTrained: number | null; volumeKg: number | null; minutes: number | null
  activity: { week: string; workouts: number }[] | null
  trained: Trained | null
}
```

- Put the contract's table in one pure function, `audience(relation, isPrivate): 'full' | 'open' | 'locked'`, and build the answer from it. `incoming` and `outgoing` count as strangers. Self-check every pair.
- `id` is null for a guest. No `currency` in any case. `as=stranger` works only on your own profile (for "See my public profile"); `viewer` stays `self`.
- Unknown name, admin, or gone → the same 404: `person_unavailable`, "This link doesn't lead to anyone. They may have changed their username."
- "Everyone posts" need nothing here: Phase 2 adds them to the page.

**3. `social/trained.ts`.** Pure `trainedState(sessions, now, allowed): Trained | null`. Not allowed → null. An unfinished workout started under 4 hours ago → `now`. Otherwise the newest finished workout whose `privacy` is **not** `private` or null → today, yesterday or days. None → null. A workout marked Only me must not show up as "Trained today". Self-check: 3 h 59 and 4 h 01, just past midnight, private only. Fill `trained` on friend rows, and `now` (friends training now, 20 at most, first page). Read all sessions for the page's friends in one query, not one each.

**4. Boards.** `GET /social/leaderboard` answers `{ rows, me, total, nextCursor }`, `BoardRow = { position; user: PersonCard; value; unit; display; rank?; predicted?; you }`, `unit: 'percent' | 'lp' | 'kg' | 'days' | 'workouts' | 'score'`.
- Work out the full order first, ties by name then id, then positions, then `view.rankedCard`. So everyone sees the same places, and the place matches `standing` on the profile. Masked rows on Everyone stay; the friends board has no masked rows.
- 20 rows after `cursor` (the last position). `me` is always there if I am on the board.
- `relative` and `wilks` leave out anyone with `hideBodyweight` on, except yourself: score and lifts together give the weight away.
- `ponytail:` still one pass per member per request, as today. Past a few hundred members, keep each board for a minute.

**5. Old `/leaderboard/*`.** Kept until the old page goes. The controller passes the viewer; rows become `{ rank, userId, name, profileImage, score }` with the same masking and the same bodyweight rule. In `app/leaderboard/page.tsx` delete the line with bench, squat, deadlift and bodyweight.

**6. Editing.** In `ProfileService.update`, check a **changed** username with C's `checkUsername`. An unchanged one always passes. If C1 is not merged yet, leave today's check and say so in your report.

**7. Old screens.** `u/[username]/page.tsx`: hide a tile whose value is null; when `locked`, show the card and "This profile is private." Friends page boards: read `r.data.rows`.

## Edge cases

- **61** Blocked: 404 on the profile, masked on Everyone, gone from the friends board.
- **64** No `weightKg` anywhere in this piece's answers.
- **65** A stranger's answer has no times, no weeks, no current streak, no `trained`.
- **73** The profile opens signed out. **74** An old username says so. **75** Own profile gives `viewer: 'self'`.
- **76** Boards page at 20 with the right places.

## Prove it

`tools/checks/e-profiles.mjs`: reads Maya's profile as guest, stranger (Tanvir), friend (hero), self, self as stranger, then with `privateProfile` on, then blocked. Compare each field with the table, printed as a grid. Search the raw text of every answer from `/profile/u/*`, `/social/leaderboard` (all 8 metrics) and `/leaderboard/*` for `weightKg`, `currency`, `email` and `@`: none. Start a workout as Maya: hero's friends list says `now`, Tanvir sees nothing; switch `showTrainingNow` off: null. Undo everything. Open `/u/mayalifts` signed out on 4150. `bash tools/check.sh`.

## Not in this piece

Leagues (D), compare lifts and the new profile screen (Phase 2), store.

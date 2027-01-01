# P1-E1: one rule for who sees whom, and Block

**After:** P1-E0, and the Director adding `entities-e.md`. **Everything else in squad E needs this one.** D and B import its helper.

**Goal.** Add `PeopleService`, the only place that decides whether two people can see each other, and build Block on it. Then make friends, requests, search and referrals use it.

## Read first

- `docs/v3/contracts/social.md` parts 1 and 2: the shapes and the words. `contracts/entities-e.md`.
- `backend/src/social/social.service.ts`: 81–87 (`publicUser`, which leaks part of an email), 175–303 (friends, search), 305–353 (referrals), 412–417 (`byIds`).
- `backend/src/profile/preferences.ts`: `preferencesOf(user)`.
- `backend/src/auth/auth.service.ts` lines 16 and 60–70: what signup imports from `social.service.ts`. Those exports must not move.

## Build

**1. Split `social.service.ts`, no change in behaviour. Own commit.** `posts.service.ts` (`PostsService`) takes 355–410 and 419–679 with `REACTIONS`, `Post`, `FeedScope`. `boards.service.ts` (`BoardsService`) takes 681–784 with the metric types. `social.service.ts` keeps handles, friends, referrals and its self-check. `friendIds`, `byIds` and `PublicUser` (now `PersonCard`) go to `people.service.ts`. The controller calls the right service. P1-E2 and P1-E3 then never touch the same file.

**1b. Two small additions, second commit.** In `posts.service.ts` replace `assertVisible` with a pure, exported `canSee({ privacy, completed, mine, friend, gone, reported }): boolean` and `visibleSession(view, id): Promise<GymSession>`, which throws `post_unavailable` (404, words in the contract) for every no. Mine → yes, if completed. Otherwise not completed, gone or reported → no; `discovery` → yes; `friends` → friend; anything else, including `null` → no. Self-check all of these. In `profile/preferences.ts` add `privateProfile: false`, `hideBodyweight: true`, `showTrainingNow: true`, `allowTags: true`, and mirror them in `frontend/src/lib/feedback.ts`. Skip this if P1-A5 has merged: it adds the same four. Both files are squad A's: the Director clears this one edit before you start.

**2. `people.service.ts` and `people.module.ts`.** Exactly as the contract. Repositories: `User`, `Friendship`, `UserBlock`, `Report`. It imports no other service.
- `view()` runs four small queries once: my friendships, blocks where I am either side, my reports. For `null` it runs none.
- `card()`: `name`, else `username`, else `'Lifter'`. Never the email.
- `rankedCard()`: `MASKED` when gone, or when `preferencesOf(user).privateProfile` and the relation is not `self` or `friend`.
- Put the decisions in pure functions (`relationOf`, `isMasked`) and check them in `__selfcheck()`: a block in either direction gives gone for both; a private stranger is masked, a private friend is not; a guest sees a private person masked; you are never gone to yourself; a user with no name and no username gives `'Lifter'`, not their email.

**3. `limiter.ts`.** `new Limiter(max, perMs).take(key): number`, 0 when allowed, else seconds to wait. A sliding window in memory. `ponytail:` it resets on restart, which is fine: the server is one process because sql.js keeps the database in memory. Self-check the edge of the window.

**4. `text.ts`.** `cleanText(raw, max)`: not a string gives `''`; `normalize('NFC')`; `\r\n` to `\n`; remove control characters except `\n`, and U+200B, U+2060, U+FEFF and U+202A to U+202E, U+2066 to U+2069. **Keep U+200C and U+200D**: Bangla and family emoji need them. At most two line breaks in a row; trim; cut to `max` code points. `textLength(s)` counts code points. A string of only spaces, zero-width marks or joiners is `''`. Self-check each of these.

**5. `post-cleanup.ts`.** `forgetPost(db, sessionId)`: three deletes, `post_reactions`, `post_comments`, `session_tags`. A plain function, because Workouts cannot import Social without a cycle.

**6. Blocks**, in `blocks.controller.ts` and `blocks.service.ts`.
- `POST /social/blocks/:id`: yourself → 400 "You can't block yourself." Any other id → 200 `{ blocked: true }`, even one that does not exist (nothing is stored then), so the answer reveals nothing. If the row exists already, still 200.
- It also deletes the friendship or request in both directions, `session_tags` of either on the other's workouts, and waiting `sent_routines` between them. Old comments and reactions stay stored and hidden, and come back after unblocking.
- `DELETE` always answers `{ blocked: false }` and brings no friendship back.
- `GET` lists newest first and **leaves out anyone who has also blocked me**, or the list would say so.

**7. Friends, requests, search, referrals**, in `social.service.ts`. Where the filter goes:

| Place (old line) | Rule |
|---|---|
| `friends` 197 | Drop gone people. `incoming` and `outgoing` carry no `rank`: a stranger's rank is not yours to read |
| `request` 228 | Unknown, admin or gone → `personGone()` |
| `respond` 249, `remove` 265 | No row → 200 with today's real state, never an error |
| `search` 271 | Drop gone people |
| `referral` 307 | Drop gone people from `referred` and `claimedFrom`; keep the count, it pays a quest |
| `claimReferral` 336 | Owner gone → same answer as an unknown code |

- `GET /social/friends?cursor=`: 20 friends by lower-case name then id, `total`, `nextCursor`. The cursor is base64url of `[name, id]`; a bad one means the first page. Work out ranks only for the 20 on the page. Requests come on the first page only, 50 newest each. Leave `now: []`, `trained: null`, `alerts: false`; E3 and E5 fill them.
- `request()`: save, then read back **every** row between the two. If there are two, keep the lower id, set it to accepted, delete the other. If the unique index refuses the insert, return the state that is there. Limit: 30 new requests an hour. `remove()` also deletes tags between the two.
- `search`: drop a leading `@`; 2 characters at least; only `role: USER` and `isActivated`; name or username contains the term. A private person appears **only when the whole username is typed**. Order: exact username, starts with, the rest, then id. 20 at most. `mutual` counts friends in common, leaving out people gone to me. Limit 60 a minute.

**8. Frontend.** `lib/api/social.ts`: `block`, `unblock`, `blocked`, and `cursor` on `friends`. Nothing else: the old Friends page keeps working, showing the first 20.

## Edge cases

- **61** Block hides both ways in every place above. E2, E3, E4 and E5 cover their own; D does leagues, B shared routines.
- **68** Both ways at once, repeated, cancelled in flight: see `request()` and `respond()`.
- **75** Yourself: request → 400 "That's you."; search never returns you.
- **76** 0, 1 and 500 friends: pages of 20, `total` always right.

## Prove it

`tools/checks/e-block.mjs`, against 4151, leaves the data as it found it. With Test (hero), Maya and Nadia:

1. Before: hero finds Maya by search, and they are friends. Hero blocks Maya.
2. Both ways: search, friends list and referral no longer show the other. `POST /social/friends/<id>` gives the **same status and body** as for id 999999.
3. `POST /social/blocks/999999` equals the answer for Maya. Blocking twice is 200. Maya's block list does not hint at hero.
4. Maya blocks hero too: hero's list no longer shows Maya. Both unblock. They are not friends. Ask and accept to restore.
5. Maya and Nadia ask each other at the same moment, 10 rounds: always one friendship. Accept a request that was just cancelled: 200 `none`.
6. Nobody's `name` in any answer contains `@`.
7. A friend's post by id: 200 before the block, then the same answer as post 999999.

Limits live in memory. Restart the backend if you run the check more than twice in an hour.

Then `bash tools/check.sh quick`, and once `bash tools/check.sh`.

## Not in this piece

What feeds, comments and reactions leave out (E2), boards and profiles (E3), leagues (D), any screen.

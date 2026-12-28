# P1-E4: Report, and tagging friends

**After:** P1-E1. **Beside:** E2 and E3. Squad A builds the admin screens on this; squad B calls the tag part from Finish.

**Goal.** Anyone can report a person, post or comment in three taps, it disappears for them at once, and an admin can deal with it. A finished workout can carry tagged friends, also when it was finished with no signal.

## Read first

- `docs/v3/contracts/social.md` parts 4 and 5. `contracts/accounts.md`: "Names" (`readMine`, `writeMine`).
- `backend/src/social/people.service.ts`, `blocks.service.ts`, `limiter.ts`, `text.ts`, `post-cleanup.ts`.
- `backend/src/auth/roles.guard.ts` and `admin/admin.controller.ts` 1–25: how an admin route is guarded.
- `frontend/src/lib/offline/social.ts`: `queueReaction` is the pattern for `queueTags`. `core.ts`: an entry answered with a 4xx is dropped, so a tag call must not answer 4xx for a person it can't tag.

## Build

**`reports.service.ts`, `reports.controller.ts`, `admin-reports.controller.ts`**

Reasons, one list, sent by `GET /social/reports/reasons`:

| id | Label | For |
|---|---|---|
| `harassment` | Bullying or threats | all |
| `hate` | Hate | all |
| `sexual` | Sexual content | all |
| `danger` | Dangerous advice | post, comment |
| `fake` | Pretending to be someone | person |
| `underage` | Under 13 | person |
| `spam` | Spam | all |
| `other` | Something else | all |

- `POST /social/reports`: wrong kind or reason → 400. The target must be visible to the reporter by the same rules as reading it (`visibleSession` for a post, and for the post a comment is on), else that kind's `…_unavailable`. Yourself or your own post → 400 "That's yours. You can delete it instead." 20 a day → `slow_down`.
- `said` is filled by the server: `Name (@username): bio`, the caption, or the comment, 500 letters at most. `note` is `cleanText(…, 500)`, optional.
- Reporting the same thing again updates the row, and sets `fixed` back to `new`.
- A person: also call `BlocksService.block`, and answer `blocked: true`. One mechanism, one list to undo it from. A post or comment: nothing more to do, `PeopleService.view` reads the row.
- Nobody is told, ever.

Admin, `@Controller('admin/safety')` with `JwtAuthGuard, RolesGuard` and `@Roles(ADMIN)`:
- `GET reports?status=new|looking|fixed&cursor=`: 20, newest first by id, cursor is the id; no status means all. `counts` always covers all three. `others` is how many **other** reports name the same target. Admins see real names, blocks don't apply.
- `PATCH reports/:id { status }`: allow-list.
- `POST reports/:id/remove`: comment → delete the row; post → `privacy: 'private'`, caption null, `forgetPost`; person → 400 "Open the member to remove them." Sets `removedAt` and `fixed` on every report of that target. Already gone → 200, the same end state.

**`tags.service.ts`, `tags.controller.ts`**

- `PUT /social/posts/:id/tags { userIds }`: my own workout, finished or not, else `post_unavailable`. Not an array → 400. Take unique whole numbers, the first 10. Keep friends with `allowTags` on; leave the rest out in silence. New person: add a row. `off` and listed again: `state` null. Not listed: `state = 'off'`. `refused` never changes. Answer `{ tags: PersonCard[] }`.
- `DELETE /social/posts/:id/tags/me`: sets `refused`. Always 200 `{ ok: true }`.
- `GET /social/friends/taggable`: friends with `allowTags` on, by name, 500 at most, **no photo**: photos are stored as text and would fill the phone's storage, which the workout queue shares.

**Frontend.** `lib/api/social.ts`: `reportReasons`, `report`, `setTags`, `untagMe`, `loadTaggable()`; the last saves with `writeMine('reprush_taggable_v1', …)` and falls back to `readMine`. If `lib/account.ts` isn't there yet, use `read` and `write` from `lib/offline/core.ts`. `lib/offline/social.ts`: `queueTags(sessionId, userIds)`, kind `tags`, keeps only the newest entry per workout, sends with `resolveSessionId`. An empty list is sent only if one was queued or saved before. `lib/api/admin.ts` belongs to A: give them the three calls in your report. Ask the Director to export `queueTags` from `lib/offline/index.ts`.

## Edge cases

- **62** Three taps: Report, reason, Send. Hidden at once, in admin at once.
- **67** One row per person per workout, so they are told once. They can take it off for good, and `allowTags` off keeps new ones out. Turning it off leaves old tags as they are.
- **3** Finished offline: `queueStartSession`, sets, `queueCompleteSession`, `queueTags`; the entry finds the real id. If the workout was empty and thrown away, the tag call gets 404 and is dropped, which is right.
- **69** The reporter's account goes: the report stays, without them. The subject's goes: the report goes.

## Prove it

`tools/checks/e-safety.mjs`: hero reports a comment by Maya → missing from hero's `GET comments`, still there for Nadia; admin sees it with the right `said`; Maya deletes the comment, `said` is still there; report twice → one row; a normal member on `/admin/safety/reports` → 403. Reporting a private post and post 999999 give the same answer. Remove a reported post → `post_unavailable` for others, still in the author's history. Tags: a friend, a stranger, 999999 and yourself in one call → only the friend; the same call twice → one row; `refused` survives a new `PUT`; hero blocks the tagged person → the tag is gone.

`tools/checks/e-tags-offline.mjs`: run `lib/offline` under Node with a small fake `localStorage` and a stub `navigator`, queue a whole offline workout with tags under a temporary id, flush against 4151, then read the post: tagged. Flush again: nothing sent. `bash tools/check.sh`.

## Not in this piece

The sheets and admin pages (Phase 2 and 3), telling the tagged person (E5).

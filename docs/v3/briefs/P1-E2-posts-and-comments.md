# P1-E2: posts, comments and reactions that respect privacy

**After:** P1-E1. **Beside:** E3 and E4 (different files; only `social.module.ts` and `lib/api/social.ts` are shared, add your lines at the end).

**Goal.** Every read and write of a post goes through one visibility check that includes blocks, reports and privacy. Feeds and comments page without repeats, comments are safe text, and an author can change or remove a post without losing the workout.

## Read first

- `docs/v3/contracts/social.md` parts 1, 3 and 4.
- `backend/src/social/posts.service.ts` (from `social.service.ts` 355–679): `feed`, `post`, `assertVisible`, `buildPosts`, `myReactions`, `react`, `comments`, `comment`, `deleteComment`.
- `frontend/src/components/social/feed.tsx` 32–60, 125–200, 230–262, 350–372. `frontend/src/app/(tabs)/profile/reactions.tsx`.

What was wrong at `c9ba4ce`, seen in the running app: a private post answered 403 and a missing one 404, so ids could be probed (E1 fixes that). Discovery gives strangers the exact time someone finished. A comment of 5,000 letters is cut to 500 in silence, one of zero-width marks is accepted, a number crashes with 500, and 30 comments in one second all go through. Two workouts can share a `completedAt`, so paging by it can skip one.

## Build

**One check.** `canSee` and `visibleSession(view, id)` are there from E1. `post`, `react`, `comments`, `comment`, `reactors` and `myReactions` all use them. No `ForbiddenException` stays in this file: "not yours to delete" becomes `comment_unavailable`.

**Feeds.** Page size 20. Drop authors who are gone and `view.reportedPosts` **in the query** (`Not(In(...))`), so pages stay full.
- Friends: order `completedAt DESC, id DESC`. Cursor is base64url of `[completedAt ms, id]`; next page is "earlier time, or same time and lower id".
- Discovery: authors with `role: USER` only, order `id DESC`, cursor is the id. It carries no time on purpose.
- A cursor that doesn't parse gives the first page.

**`buildPosts`.** Takes the `View`. Adds `completedAt`, `day`, `tags`, `bodyweightKg` and `mine` as the contract says. `day` is the local day of `completedAt`. Reaction counts, comment counts and `myReaction` leave out gone people. `tags`: rows with `state` null, people not gone. `bodyweightKg`: only when `hideBodyweight === false`, the newest `body_weight_logs` row dated on or before `day`, else null. Missing author: `{ ...MASKED, name: 'Deleted lifter' }`.

**Comments.**
- `POST`: `cleanText(text, 10_000)`. Empty → 400 `comment_blank` "Say something first." Over 500 by `textLength` → 400 `comment_too_long` "That's over 500 letters. Trim it a bit." Never cut. Stored and returned as plain text; links are not made tappable anywhere.
- Limits per person: 10 a minute and 100 a day → 429 `slow_down`. Check the limit after the text, so a refused text costs nothing.
- Returns the new comment. `GET`: 20 newest, `before=<comment id>` for older, each page oldest first, ordered by `id` (`createdAt` only has seconds). Leaves out gone people and `view.reportedComments`; `total` agrees.
- Delete: your own, or any on your own post. Otherwise `comment_unavailable`.

**Reactions.** `react` sets what is sent, `null` clears, unknown → 400. If the unique index refuses the insert, update instead. No rate limit: this comes through the offline queue, which drops anything answered with a 4xx. New `GET /social/posts/:id/reactions` as in the contract, newest first, 20 a page; today no endpoint says **who** reacted, though the design has that screen. `myReactions`: same visibility check, leave out gone people, and `sessionAt` is null unless the workout is mine or a friend's.

**My post.** `PATCH`: own finished workout, else `post_unavailable`. Caption `cleanText(…, 300)`, empty means null. `privacy` must be `private | friends | discovery`, else 400. `hideBodyweight` must be a boolean. `DELETE`: set `privacy: 'private'`, `caption: null`, then `forgetPost`. The workout, its sets and its rewards stay.

**Frontend, only what keeps the old screen right.** `lib/api/social.ts`: the new calls; `comment(id, text, key)` sends the idempotency header. `feed.tsx`: read `r.data.comments` and use `total` for the count; after sending, load again; keep the text and show "That didn't send. Try again." when it fails; show `day` when `completedAt` is null. `reactions.tsx`: allow a null `sessionAt`. Export `newCommentKey()`: the same key is sent again only after **no answer at all**; any answer gets a new key.

## Edge cases

- **61, 62** Gone people and reported items are missing everywhere, and a direct id gives `post_unavailable`.
- **63** `privacy` null is seen by nobody else.
- **64** `bodyweightKg` null unless switched off on that post.
- **65** Strangers get `day`, never a time.
- **66** Author makes it private while a friend has it open: every later call answers `post_unavailable`.
- **69** Missing author reads "Deleted lifter", nothing crashes.
- **70, 72** Text rules above; the text stays after a failure.
- **71** Three reactions at once end as one row. The same reaction sent twice stays on.
- **76** 45 posts page as 20, 20, 5 with no repeats, two of them with the same `completedAt`.

## Prove it

`tools/checks/e-posts.mjs`: one numbered check per line above, each printed with its case number. Compare the private, blocked, reported and missing answers as whole strings. Check the discovery page and its cursor for any time. Send `'   '`, `'\u200b\u200b'`, `123`, 500 and 501 emoji, `<script>alert(1)</script>` and a Bangla line with U+200C; the last two come back unchanged. Undo what you change. Then open `/friends` on 4150, comment, react, scroll to the third page: no console error. `bash tools/check.sh`.

## Not in this piece

Making reports and tags (E4), notifications (E5), new screens (Phase 2), the finish screen (B).

# P1-E5: the notifications list and the bell

**After:** P1-E1 and P1-E4. The Director adds `NotificationsModule` to `app.module.ts`.

**Goal.** `GET /notifications` tells you what happened, worked out from rows that already exist, with one count for the bell. Nothing new is stored except when you last looked.

## Read first

- `docs/v3/contracts/social.md` part 6: types, words, routes, switches.
- `backend/src/gamification/rules.ts`: `streakWithFreezes`, `dayKey`, `isoWeek`. `gamification.service.ts` 65–133.
- `backend/src/ranks/ranks.service.ts` 40–47 (a muscle starts to slip after 30 days), `overview` 380. `ranks/e1rm.ts`.
- `backend/src/social/posts.service.ts`: `canSee`.

**Trap.** Do not call `GamificationService.summary()`. It pays out Spark and reports it once in `justAwarded`; calling it here would swallow the message the top bar shows.

## Build

New folder `backend/src/notifications/`.

**`words.ts`**, pure. `wordsFor(event): { title, body, href }` for all 11 types, exactly as in the contract, without `news`. Workout names go mid-sentence in lower case ("your leg day"); no name gives "your workout". A missing person is "Someone". Weights follow `units`: one decimal at most, `117.5 kg`, `259 lb`. No emoji. Self-check one example per type, plus 1, 2 and 5 people, pounds, and an 80-letter comment cut on a code point.

**`notifications.service.ts`.** One method per source, each returning `{ id, type, at, … }`. All of them drop people who are gone and posts I can't see.

| Type | Where from | `id` | `at` |
|---|---|---|---|
| `request` | `friendships`, pending, to me | `request:<row>` | `createdAt` |
| `accepted` | `friendships`, accepted, asked by me | `accepted:<row>` | `respondedAt`; skip if null |
| `reaction` | `post_reactions` on my workouts, not mine, one item per post | `reaction:<session>` | newest |
| `comment` | `post_comments` on my workouts, not mine, one item per post | `comment:<session>` | newest |
| `tag` | `session_tags` for me, `state` null | `tag:<row>` | `createdAt` |
| `routine` | `sent_routines` to me, `state` null | `routine:<row>` | `createdAt` |
| `trained` | Finished workouts of friends I follow, since I switched it on | `trained:<session>` | `completedAt` |
| `passed` | See below | `passed:<friend>:<exercise>` | that set's `loggedAt` |
| `streak` | Streak of 2 or more, nothing today, after 17:00 | `streak:<day>` | 17:00 today |
| `slipping` | See below | `slipping:<exercise>:<last day>` | last set + 26 days |
| `quests` | Weekend, and weekly quests still open | `quests:<iso week>` | Saturday 09:00 |

- `passed`: pure `passes(mine, theirs)`. Walk both people's sets on one lift in time order, keep each best estimated 1RM, and return the last moment theirs went from not above mine to above it, only if I had one and theirs is still above now. Use only friends' workouts I can see: an Only me workout must not come out this way. Leave out warm-ups and sets with no `exerciseId`. Last 14 days. One item per friend, the newest. Self-check: overtaken then taken back → none; equal → none; I never did the lift → none.
- `slipping`: the biggest muscle whose last set is 26 to 60 days old; name its most-logged lift. Under 30 days "is about to slip", from 30 "is slipping". One item only. If D's contract has a function for this, use theirs.
- `quests`: add `GamificationService.weekly(userId): { done, of, endsAt }`, built from `measure` and `pick`, writing nothing. Sunday's title says "end tonight".
- `streak`: with a freeze banked the title is "A freeze covers you tonight".
- Day and hour are the server's until D's time zone helper lands.
- `streak`, `slipping`, `passed` and `quests` are left out when their switch is off. `alerts` needs both people to be friends still.

Put together: last 30 days, newest first, then by `id`; 20 a page; cursor is base64url of `[at ms, id]`. An item whose `at` moves simply comes back on top.

**Unread.** `at` later than `users.notificationsSeenAt`; if that is null, later than 7 days ago, so nobody starts with 60. `POST /notifications/seen { at }` stores the latest of the old value and the earlier of `at` and now. Something that arrives while the page is open stays unread. A junk date → 400.

Keep a person's built list for 30 seconds in memory and drop it on `seen`: the bell and the page ask one after the other, and `passed` reads many sets. `ponytail:` built on each read; if it passes 200 ms with 500 friends, store events.

**`PATCH /social/friends/:id { alerts }`** in `social.service.ts`: friends only, else `person_unavailable`. Sets my side's column to now or null. Fill `alerts` on friend rows.

**Frontend.** New `lib/api/notifications.ts` with `list`, `unread`, `seen`, and `NotificationItem`. The Director adds the export to `lib/api/index.ts`. No screen: `inbox` is a Phase 2 piece.

## Edge cases

- **61** Block someone: their items vanish at once, the count too (drop the kept list on block).
- **66** A post made private takes its `trained` and `tag` items with it.
- **67** Untag and tag again: same row, same `at`, not unread again.
- **57, 82** The list is right whether or not push is allowed, and the same on every phone.
- **101** Pounds in `passed`.

## Prove it

`tools/checks/e-notifications.mjs`: as hero, note the count; Maya reacts, comments and tags hero, each raises the right item with the exact words; a second reaction joins the same item. `seen` → 0; a new comment → 1. Block Maya → her items are gone; unblock. Page through everything: no repeats. `GET /gamification/me` before and after a call to `/notifications` shows the same `currency`. Time ten calls: under 200 ms each on the seeded data. `bash tools/check.sh`.

## Not in this piece

Push (P2-E2), the Notifications screen, the switches' screen (A). `news` waits for A's `announcements` in Phase 3.

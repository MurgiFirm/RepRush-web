# Contract: people, posts, safety, notifications

Squad E. Everything here is under `/api`. `E1` to `E5` name the Phase 1 piece that delivers a line. Preference names and defaults live in `contracts/settings.md` (squad A), which wins if it differs.

## 1. One helper decides who sees whom (E1)

`backend/src/social/people.service.ts`, from `PeopleModule` (`people.module.ts`). It imports no other service, so ranks, workouts, leaderboard, push and profile can all import it without a cycle.

```ts
interface PersonCard { id: number | null; name: string; username: string | null; avatarId: string | null; profileImage: string | null }
type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'stranger' | 'guest'   // incoming: they asked me

people.view(viewerId: number | null): Promise<View>      // one load, then every check is synchronous
interface View {
  viewerId: number | null
  friends: Set<number>
  gone(userId: number): boolean          // blocked, either way round. Treat as "does not exist"
  relation(userId: number): Relation
  card(user: User): PersonCard           // never falls back to an email
  rankedCard(user: User): PersonCard     // MASKED if gone, or if private and not my friend
  reportedPosts: Set<number>; reportedComments: Set<number>
}
export const MASKED: PersonCard          // { id: null, name: 'Private lifter', username: null, avatarId: null, profileImage: null }
personGone(): NotFoundException          // the only refusal to use for a person
```

**The rule.** Lists drop people who are `gone`. Ranked tables (the Everyone board, leagues) keep the row, its place and its score, but show `MASKED`: a missing place would give the block away, and everyone must agree on who gets promoted. A masked row is not tappable. Admin accounts are left out of search, Discovery, boards and leagues.

**Refusals** never say why. A blocked id and an id that never existed get the same status, code and words.

| `code` | Status | `message` |
|---|---|---|
| `person_unavailable` | 404 | That person isn't here. |
| `post_unavailable` | 404 | This post isn't here. It may be private or deleted. |
| `comment_unavailable` | 404 | That comment is gone. |
| `slow_down` | 429 | Give it a minute, then try again. (plus `retryAfter` in seconds, as in `account.md`) |

If the screen already showed the post, it says "This post is private now" instead (case 66).

**Other squads must call it here:**

- **D, `ranks.service.ts` `leagues()` (line 451).** Load only `role: UserRole.USER`, sort and mark the zones on the full table, then replace each row's identity with `view.rankedCard(u)`. Today it sends `u.name ?? u.email` (line 464): **a member with no name has their email shown to everyone.** `LeagueRow.userId` becomes `number | null`.
- **B, shared routines (`sharedFolder`, `claimSharedFolder`).** If `view.gone(folder.userId)`, answer exactly as for an unknown code. `GET /profile/shared/:code` must open signed out (case 73). Leave exercise `notes` and `weightKg` out of both the preview and the copy.

## 2. People (E1, E3)

```ts
POST   /social/blocks/:id   → { blocked: true }     // same answer for any id; ends friendship, requests and tags
DELETE /social/blocks/:id   → { blocked: false }    // does not bring the friendship back
GET    /social/blocks       → { people: PersonCard[] }
GET    /social/friends?cursor= → { friends: FriendRow[]; now: FriendRow[]; total: number; nextCursor: string | null; incoming: RequestRow[]; outgoing: RequestRow[] }
GET    /social/search?q=    → (PersonCard & { status: 'none'|'friends'|'incoming'|'outgoing'; mutual: number })[]   // 20 at most
POST   /social/friends/:id | /accept | /decline, DELETE /social/friends/:id → { status: 'none'|'pending'|'accepted' }
GET    /social/leaderboard?scope=&metric=&cursor= → { rows: BoardRow[]; me: BoardRow | null; total: number; nextCursor: string | null }
type FriendRow = PersonCard & { rank: Rank; since: string; trained: Trained | null; alerts: boolean }
type Trained = { state: 'now'|'today'|'yesterday'|'days'; days: number }     // friends only; null when they switched it off
```

`GET /profile/u/:username` works signed out and answers by who is asking:

| | Self | Friend | Stranger or signed out | The same, private profile | Blocked |
|---|---|---|---|---|---|
| Name, username, lifter, title, border | yes | yes | yes | yes | 404 |
| Photo, bio, medals, rank, place, level, workouts, best streak, Everyone posts | yes | yes | yes | no, `locked: true` | 404 |
| Current streak, activity by week, days, minutes, volume, records, join date | yes | yes | no | no | 404 |
| "Training now", last trained | no | if they allow it | no | no | 404 |
| Bodyweight, Spark, email | no | no | no | no | 404 |

Fields a viewer may not see are `null`, never missing.

## 3. Posts (E2)

A post is still a finished workout whose `privacy` is `friends` or `discovery`.

```ts
interface Post { …today's fields; completedAt: string | null; day: string; tags: PersonCard[]; bodyweightKg: number | null; mine: boolean }
```

- `completedAt` is `null` unless the viewer is the author or a friend. Everyone gets `day` (`YYYY-MM-DD`).
- `bodyweightKg` is set only when the author switched hiding **off** for that post. `gym_sessions.hideBodyweight`: `null` means hidden.
- `GET /social/feed?scope=&before=` keeps its shape. `nextCursor` is opaque.
- `PATCH /social/posts/:id { caption?, privacy?, hideBodyweight? }` → `Post`. `DELETE /social/posts/:id` keeps the workout, makes it private, and removes its caption, comments, reactions and tags.
- `GET /social/posts/:id/reactions?cursor=` → `{ total; counts: { emoji; count }[]; people: { person: PersonCard; emoji }[]; nextCursor }`.
- `GET /social/posts/:id/comments?before=` → `{ comments: Comment[]; total; nextCursor }`, newest page first, oldest at the top. `POST` returns the new `Comment`.
- `react` **sets** the emoji you send; `null` clears it. It is no longer a toggle, so a replay is harmless.

## 4. For squad B's finish and history

```ts
// '@/lib/offline'
queueTags(sessionId: number, userIds: number[]): void          // E4. Call after queueCompleteSession; temp ids are fine
// '@/lib/api'
loadTaggable(): Promise<{ id: number; name: string; username: string | null; avatarId: string | null }[]>   // E4. Saves the list with writeMine, so it works offline and per account
// backend/src/social/post-cleanup.ts (plain functions, no module)
forgetPost(db: EntityManager, sessionId: number): Promise<void>   // E1
// backend/src/social/text.ts
cleanText(raw: unknown, max: number): string                      // E1. Caption limit is 300
```

`PUT /social/posts/:id/tags { userIds }` replaces the list, keeps only friends who allow tags, 10 at most, and is safe to repeat.

**What must hold when a workout is finished, edited or deleted (cases 20, 63):**

1. Every workout starts on Friends, or on Only me when `postWorkouts` is off. Never on Everyone. `autoShare` is no longer read. A missing or unknown `privacy` is stored as `null`, which nobody else can see. (`null` is also what the Rank Calculator's own entries have.)
2. Finish sends `hideBodyweight`, starting from the preference. A second "complete" for a finished workout changes nothing, or an outbox replay would undo a later change of privacy.
3. Editing sets keeps the workout's `id`. The post recalculates itself; comments, reactions and tags stay.
4. Deleting a workout, or its last set, calls `forgetPost` first. Open screens then get `post_unavailable`. `reward_claims` are not touched.

## 5. Reports, for squad A's admin (E4)

```ts
POST  /social/reports { kind: 'person'|'post'|'comment'; id: number; reason: ReportReason; note?: string } → { ok: true; blocked: boolean }
GET   /social/reports/reasons → { id: ReportReason; label: string; kinds: ReportKind[] }[]
GET   /admin/safety/reports?status=&cursor= → { reports: AdminReport[]; counts: { new: number; looking: number; fixed: number }; nextCursor }
PATCH /admin/safety/reports/:id { status: 'new'|'looking'|'fixed' } → AdminReport
POST  /admin/safety/reports/:id/remove → AdminReport      // takes the post or comment down and marks it fixed
interface AdminReport { id; kind; targetId; reason; reasonLabel; note: string|null; status; createdAt; reporter: PersonCard|null; subject: PersonCard; said: string|null; others: number; removed: boolean }
```

Reporting a person also blocks them. Reporting a post or comment hides that one thing from the reporter.

## 6. Notifications (E5)

```ts
GET  /notifications?cursor= → { items: NotificationItem[]; unread: number; nextCursor: string | null }
GET  /notifications/unread  → { count: number }                 // the bell; show "9+" above 9
POST /notifications/seen { at: string } → { count: number }     // `at` of the newest item shown
PATCH /social/friends/:id { alerts: boolean } → { alerts: boolean }   // "Tell me when Nia trains"
interface NotificationItem { id: string; type: NotificationType; at: string; title: string; body: string | null; href: string; person: PersonCard | null; people: number; rank: Rank | null; unread: boolean }
```

Words, routes and types are in `backend/src/notifications/words.ts`. Push uses the same function, so the two can't disagree. What people did is always in the list; nudges and all pushes follow the switches.

| Type | Title | Body | Goes to | Switch |
|---|---|---|---|---|
| `request` | Priya wants to be friends | | `/friends/requests` | `notifySocial`, push only |
| `accepted` | Nia said yes | You're friends now. | `/u/<username>` | `notifySocial`, push only |
| `reaction` | Nia reacted to your leg day · Nia and 3 others reacted to your leg day | | `/friends/post/<id>` | `notifySocial`, push only |
| `comment` | Nia commented on your leg day · Nia and 2 others commented on your leg day | first 80 letters of the latest | `/friends/post/<id>` | `notifySocial`, push only |
| `tag` | Nia tagged you in leg day | | `/friends/post/<id>` | `notifySocial`, push only |
| `routine` | Nia sent you a routine | Leg day, 5 lifts | `/friends/routine/<id>` | `notifySocial`, push only |
| `trained` | Nia finished leg day | 52 min, 14 sets | `/friends/post/<id>` | the switch on that friend |
| `passed` | Nia passed you on back squat | 117.5 kg × 3. Your move. | `/friends?tab=boards` | `notifyPassed` |
| `streak` | Your streak ends at midnight · A freeze covers you tonight | Twenty minutes counts. | `/workout` | `notifyStreak` |
| `slipping` | Romanian deadlift is about to slip · is slipping | 26 days since your last set. | `/ranks?tab=lifts` | `notifyRank` |
| `quests` | Weekly quests end tomorrow · end tonight | 1 of 3 done | `/profile/quests` | none, and never pushed |
| `news` | the title an admin wrote | its body | its `href` | `notifyNews`, push only. From Phase 3, out of A's `announcements` |

## 7. Spark, for anyone who pays or charges

Today `users.currency` is a stored number that three places read and then write. From P3-E1, use only `SparkService` (`backend/src/gamification/spark.service.ts`): `credit(userId, key, amount, xp?)` → `boolean`, `spend(userId, key, price)` → `'ok' | 'already' | 'poor'`. B's routine packages use `spend(userId, 'buy:package.<id>', price)`. Old themes are refunded there (brief P3-E1).

## Needs from others

- **A:** `settings.md` already has the preferences and `PushService.notify`. The four columns listed at the end of `entities-e.md` go into `PERSON_COLUMNS`.
- **D:** the leagues change above, and the day helper for time zones. Until it lands, E uses the server's day.

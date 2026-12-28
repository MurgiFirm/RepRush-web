# Contract: what squad E's screens read and write

For the frontend phase. Built by F-E0. Every shape was taken from a real answer of the v3 server on 28 December. **SAMPLE** marks what the server can't do yet: sample data from `lib/sample/social.ts`, `store.ts` or `notifications.ts`, by the rules in `kit.md`. Import each file by its own path, `@/lib/api/people`. The server design is in `social.md`, and the shapes here are the same, so the real call replaces the sample in one line.

Old objects (`socialApi`, `profileApi`, `gameApi`) stay as they are until F-E10, because old screens use them.

## Rules for all of these

- They answer `Promise<{ data: T }>`. **"Not there for you" is `data: null`, not an error**: a missing, private or blocked thing all look the same. Everything else rejects, and `useLoad` shows it.
- `sayNo(e, fallback)` in `lib/api/people.ts` turns a failed write into words, on top of `errorWords` from squad D's `lib/api/errors.ts` (F-D0). No answer at all: "No signal. Try again when you're back online." Server words are used only from the table in F-E0; anything else gives `fallback`.
- "Me" is the cached user, `useAuth()` in a component and `reprush_user_v1` in a function. Signed out, `me` is null.

## Shapes

```ts
type PersonCard = { id: number | null; name: string; username: string | null; avatarId: string | null; profileImage: string | null }
type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'stranger' | 'guest'
type Trained = { state: 'now' | 'today' | 'yesterday' | 'days'; days: number }
type FriendRow = PersonCard & { rank: Rank; since: string; trained: Trained | null; alerts: boolean }
type RequestRow = PersonCard & { rank: Rank; since: string }
type FoundRow = PersonCard & { status: 'none' | 'friends' | 'incoming' | 'outgoing'; mutual: number }
type BoardLine = { position: number; user: PersonCard; value: number; rank?: Rank; predicted?: boolean; you: boolean }

type Post = {
  sessionId: number; user: PersonCard; rank: Rank; mine: boolean
  completedAt: string | null; day: string               // time only for the author and friends, everyone gets the day
  caption: string | null; privacy: 'private' | 'friends' | 'discovery'
  durationSec: number; volumeKg: number; sets: number; prs: number
  muscles: { muscleId: MuscleId; share: number }[]; exercises: string[]
  reactions: { emoji: string; count: number }[]; myReaction: string | null; comments: number
  tags: PersonCard[]; bodyweightKg: number | null
}
type PostComment = { id: number; text: string; createdAt: string; mine: boolean; user: PersonCard }

type PublicProfile = {
  viewer: Relation; locked: boolean
  header: PersonCard & { bio: string | null; joinedAt: string | null; title: string | null; border: string | null; banner: string | null; medals: { id: string; emblem: string; material: string }[] }
  rank: Rank | null; place: { position: number; of: number } | null; level: number | null
  workouts: number | null; bestStreak: number | null; streak: number | null; records: number | null
  versus: { name: string; mineKg: number | null; theirsKg: number | null }[] | null       // friends only
  trained: Trained | null
}
```

## Functions

**`lib/api/people.ts` → `peopleApi`**

| Function | Server today | SAMPLE |
|---|---|---|
| `friends()` → `{ friends: FriendRow[]; incoming; outgoing: RequestRow[] }` | `GET /social/friends` | `trained`, `alerts` |
| `search(q)` → `FoundRow[]`. Drops a leading `@`; under 2 letters answers `[]` without asking | `GET /social/search?q=` | `mutual` |
| `add accept decline remove(id)` → `{ status }` | `POST /social/friends/:id`, `/accept`, `/decline`, `DELETE` | |
| `setAlerts(id, on)` | | `PATCH /social/friends/:id` |
| `profile(username, as?: 'stranger')` → `PublicProfile \| null` | `GET /profile/u/:username`, trimmed by the table in `social.md` part 2. **The server still sends more than a visitor may see: drop it here, never pass it on** | `locked`, `versus`, `trained` |
| `blocks()` `block(id)` `unblock(id)` | | `GET POST DELETE /social/blocks` |
| `report({ kind, id, reason, note? })`, `reasons(kind)` | | `POST /social/reports`, `GET /social/reports/reasons` |
| `privacy()`, `setPrivacy(name, on)` for `privateProfile hideBodyweight showTrainingNow allowTags` | | `PATCH /profile`, which drops these four names today |
| `invite()` → `{ code; link; claimedFrom: PersonCard \| null; joined: PersonCard[]; quests: Quest[] }` | `GET /social/referral`; **`quests` from `GET /gamification/me`**, never from `/social/referral`: it shows 100, 350 and 800 Spark where 25, 100 and 200 are paid | |
| `useCode(code)` → `{ referrer: PersonCard; spark: number }` | `POST /social/referral/claim` | `spark: 100` for both. The server pays nobody for a code |
| `board(scope: 'friends' \| 'global', metric, cursor?)` → `{ rows: BoardLine[]; me: BoardLine \| null; total; nextCursor }` | `GET /social/leaderboard`, a plain list; cut into 20s here. Never `display`: it has kilos and an emoji in it | masking of blocked and private people |
| `sharedRoutine(code)` → `SharedRoutine \| null` | `GET /profile/shared/:code` | the answer when signed out: the server says 401 |
| `takeSharedRoutine(code)` | `POST /profile/shared/:code/claim` | |
| `sentRoutine(id)`, `takeSentRoutine(id)`, `refuseSentRoutine(id)` | | `/social/routines/:id…` |

`SharedRoutine = { code: string | null; name: string; owner: PersonCard | null; note: string | null; routines: { name: string; exercises: { name: string; sets: number; reps: string }[] }[] }`. Weights and notes in the server's answer are dropped. `sets` arrives as a list of sets, not a number.

**`lib/api/posts.ts` → `postsApi`**

| Function | Server today | SAMPLE |
|---|---|---|
| `feed(scope, before?)` → `{ posts: Post[]; nextCursor: string \| null }` | `GET /social/feed` | `tags`, `bodyweightKg` |
| `one(id)` → `Post \| null` (403 and 404 are null) | `GET /social/posts/:id` | same |
| `comments(id)` → `PostComment[]`, oldest first | `GET /social/posts/:id/comments` | |
| `comment(id, text)` → `PostComment`; the server answers with the whole list, take my newest | `POST` same | |
| `deleteComment(id)` | `DELETE /social/comments/:id` | |
| `whoReacted(id)` → `{ total; people: { person: PersonCard; emoji: string }[] }` | my own posts: `received` of `GET /social/reactions/mine` | other people's posts |
| `myReactions()` → `{ got; gave: { person: PersonCard; emoji: string; at: string; sessionId: number; workout: string }[] }` | `GET /social/reactions/mine` | |
| `edit(id, { caption?, privacy?, hideBodyweight? })` → `Post`, `remove(id)` | | `PATCH DELETE /social/posts/:id` |
| `untagMe(id)` | | `DELETE /social/posts/:id/tags/me` |

Reacting is `queueReaction(sessionId, emoji | null)` from `lib/offline`. **The server switches a reaction off when it gets the same one twice.** So send `null` to take it off, and never send the one that is already there.

`feed`, `one`, `comments`, `friends`, `search` and `board` leave out blocked people and reported things, from the sample's memory. So blocking and reporting can be seen working on every screen.

**`lib/api/rewards.ts` → `rewardsApi`**: `me()` is `GET /gamification/me`, typed as `Rewards`. `claim(key)` tries `POST /gamification/claim`; without an answer it calls `queueClaim(key)` and resolves `{ data: { waiting: true } }`. `showMedals(ids)` is `POST /gamification/medals/equip`, three at most. A medal's id is `<family>:<step>`, the first step is 0.

**`lib/api/me.ts` → `meApi`**: `overview()` is `GET /profile/me`, typed, with what I wear from `storeApi`'s memory laid over it. `save({ name?, username?, bio?, avatarId?, profileImage?: null, borderId?, titleId?, bannerId? })` is `PATCH /profile`; picking a lifter also removes the photo, the server does that. `photo(dataUrl)` is `POST /users/profile/image`. `cards()` → `{ id: 'streak'|'level'|'last7'|'medals'|'totals'|'routines'; on: boolean }[]` and `saveCards(list)`: SAMPLE `PATCH /profile { layout }`. The server knows an order but can't hide a card, and has no medals card.

**`lib/api/store.ts` → `storeApi`**: `all()` → `{ spark: number; level: number; wearing: { title; border; banner; lifter }; items: StoreItem[] }`, `StoreItem = { id; kind: 'theme'|'lifter'|'border'|'title'|'banner'; name; price: number; owned: boolean; free: boolean; paint: string | null; level?: number; unlock?: string }`. Real for titles, borders and banners. **Old `theme.*` ids from the server are left out.** SAMPLE: the five themes, the lifters, and the titles you earn instead of buy (`unlock` says how). `buy(id)` is real or in memory, by kind. `wear(kind, id)` is `PATCH /profile` with `titleId borderId bannerId avatarId`; a theme is `setThemeId` in the screen.

**`lib/api/history.ts` → `historyApi`**

| Function | Server today |
|---|---|
| `all()` → `PastRow[]`, newest first | `GET /workouts/sessions/history` |
| `one(id)` → `PastWorkout \| null` | `GET /workouts/sessions/:id` and `/summary`, together. A missing workout answers 200 with `null`, and its summary 404 |
| `lifts()` → `{ key; exerciseId: string \| null; name; times; bestKg; lastAt; rank: Rank \| null }[]` | `GET /workouts/exercises` joined by name with `GET /ranks/exercises` |
| `lift(key)` | `GET /workouts/progress/:id`; a lift with no id: `GET /workouts/exercises/history?name=` |

No sample anywhere in this file: it is people's training. Sets are changed with `queuePutSet` and `queueRemoveSet`, a workout is deleted with `queueBinSession`, all from squad B's F-B0.

**`lib/api/notifications.ts` → `notificationsApi`**: `list(cursor?)`, `unread()`, `seen(at)`, shapes in `social.md` part 6. All SAMPLE, but built from real friends, requests, posts and quests, so every link opens something that exists.

**`lib/use-paged.ts`**, for any list of more than 20. Any squad may use it.

```ts
usePaged<P, R>(key: string, get: (cursor?: string) => Promise<{ data: P }>, pick: (p: P) => { rows: R[]; next: string | null }, id: (r: R) => string | number):
  { first: ReturnType<typeof useLoad<P>>; rows: R[]; more: boolean; loadMore: () => Promise<void>; change: (id, f: (r: R) => R | null) => void }
```

Rows are unique by id. Loaded pages stay in memory for 10 minutes, so after Back all rows are there on the first paint and the browser finds the old place. `change` edits or removes one row everywhere the key is shown.

## Screens the design lacks

| id | Kind and place | Opened from | Brief |
|---|---|---|---|
| `theirpost` Someone's post options | Sheet over `post` | "More" on a post that isn't mine | F-E1 |
| `commentmenu` Comment options | Sheet over `post` | "More" on a comment | F-E1 |
| `editcaption` Edit caption | Sheet over `mypost` | Edit caption | F-E1 |
| `reportsheet` Report | Sheet over a post, comment or profile | three menus | F-E1 |
| `blockask` Block someone | Question over the same | three menus | F-E1 |
| `lockedprofile` Private profile | State of `/u/[username]` | | F-E4 |
| `guestprofile` Profile, signed out | State of `/u/[username]` | a shared link or QR code | F-E4 |
| `sharedroutine` Shared routine | Page `/routine/[code]` | a shared link | F-E4 |
| `privacyset` Privacy and safety | Page `/settings/privacy` | Settings (A adds the row), Edit profile | F-E4 |
| `blocked` Blocked people | Page `/settings/blocked` | Privacy and safety | F-E4 |
| `editpast` Edit a past workout | Page `/profile/history/[id]/edit` | A past workout | F-E8 |

`report` is already squad A's admin screen, so mine is `reportsheet`.

## Server work this leaves

`grep -rn "SAMPLE:" frontend/src` lists it. **Three things must be real before anyone outside this computer uses the app:** block and report, the trimmed public profile, and taking down or hiding a post. On sample data they look done and protect nobody.

# F-A8: admin, the people

**Needs:** kit A1 to A4, F-A1. **Beside:** everything in F-A2 to F-A7. **Before:** F-A9 and F-A10. Frontend only; every number here is real.

**Goal.** Whoever runs a gym sees in ten seconds who trains, who never showed up, and can do something about it. Nothing that can't be undone happens in one tap.

**Screens:** `admin` `/admin`, `members` `/admin/members`, `insights` `/admin/insights`, `member` `/admin/members/[id]`, `invite` `/admin/invite`, `removemember`.

## Read first

- `backend/src/admin/admin.service.ts`, all: what each answer holds. `frontend/src/lib/api/admin.ts`.
- `frontend/src/app/admin/{layout,page}.tsx`: goes. `components/admin/member-detail-modal.tsx`: goes. `assign-plan-modal.tsx`: stays until F-A9.
- `docs/v3/EDGE-CASES.md` 87. The look: `screens-c.js` 196–202, 206; `preview/admin.png`.

## Build

### Move

`app/admin/` → `app/(tabs)/admin/`, so the pages get the new frame. New `(tabs)/admin/layout.tsx`: loading: `PageBones`; `user.role !== 'admin'`: `notFound()`, not a redirect, so the page doesn't tell a stranger it exists. The server refuses them anyway. Commit the move with the old page inside `<OldFrame title="Admin">` first: Plans and the old modals keep working at `/admin/old` until F-A9. `components/layout/app-shell.tsx` keeps sending admins from the oldest pages to `/admin`.

`lib/api/admin.ts`: types for what is used. New in it, both pure and with a selfcheck: `canRemove(me, target, admins)` → `'yes' | 'yourself' | 'last-admin'` and `memberState(u)` → "Trained today", "Trained yesterday", "Trained 9 days ago", "Never trained", or, not activated, "Invite sent 4 days ago" from `inviteSentAt ?? createdAt`. "Training now" from the design is left out: the admin answer doesn't know it.

### Shared top: `components/admin/admin-top.tsx`

`BackBar title="Admin" parent="/settings"`, `end` `IconButton msg` "Reports" → `/admin/reports`, badge = the number of new ones from `lib/admin-reports.ts` `useNewReports()`; F-A10 fills it, here it counts `feedbackApi.all()` with status `new`. Until F-A10 the button goes to `/profile?view=feedback-admin`. Then `SegmentedTabs` Overview, Members, Plans, Insights, each with its `href`. Plans → `/admin/old` until F-A9.

### `admin`

`getStats` and `getActivity` through one `useLoad('admin/overview', …)`.

- `TileRow`: `totalUsers` "Members", `activeUsers` "Active", `pendingActivation` "Invited". Active means "has set a password", not "trains"; so the word is "Joined". → `/admin/members?show=joined` and `?show=invited`.
- `Card` "Workouts this week", total right, `Bars` with the last 7 of `perDay`, day letters, today marked. The heading's number is the sum of those bars, not `sessionsThisWeek`, which counts from Monday and would disagree.
- `Card` of rows, only those that apply: `msg` "2 new reports", sub "Oldest is from yesterday" → reports. `friends` "3 people haven’t joined yet", sub "Longest wait: 9 days" → `/admin/members?show=invited`.
- `Group` "Just now": five of `recent`, `ListRow` "Nia, leg day", sub "14 sets, 6.2 t, 2 h ago" → the member. Not in the design; the data is there and it is what an admin opens this for.
- `foot` **Invite someone** → `/admin/invite`.
- No members: `EmptyState` `wave`, "Nobody’s here yet.", "Invite the first one. I’ll be nice."

### `members`

`useLoad('admin/members', adminApi.getUsers)`. `SearchField` "Search members" on name, username and email, on the phone. `ChipRow` Everyone, Joined, Invited, in the address as `?show=`. A divided `Card` of `PersonRow`, sub `memberState`, joined ones by last workout, invited ones by longest wait. `MoreRows` after 40. No hit: "Nobody called that." `foot` **Invite someone**. Admins are not in this list: the server leaves them out; say so in one line at the end, "Admins aren’t listed."

### `member`, parent `/admin/members`

`getUserDetail(id)`. Not there (the server answers 500 for an unknown id today): take 404 and 500 with an id not in the member list as `EmptyState` "This person is gone." with **All members**.

- `Portrait` 150, name and `@username`. Below it the email in `t-s text-mute`, tap copies.
- `TileRow`: `sessionCount` "Workouts", `totalVolume` "Lifted", `prs.length` "Records". The design has Streak and Rank; the admin answer has neither, and guessing from 20 workouts would be wrong.
- `Card`: `folder` "Plan", sub the names or "None" → the give-out sheet of F-A9; until then → `/admin/old`. `chart` "Email the weekly report" → `ask` pose `point`, "Send it to Nia?", "Their last 7 days, to nia@mail.com.", yes "Send it", no "Not now" → `sendUserReport(id, 'weekly')`, toast "Sent." `lock` "Reset password" → `ask` "Reset Nia’s password?", "The old one stops working now. We email a new one to nia@mail.com.", yes "Reset it", no "Leave it", `danger` → toast "A new password is on its way."
- `Group` "Last workouts": 5 of `sessions`, text only; nothing to open, because they are not yours.
- Bodyweight is in the answer. **Don't show it.** Running a gym is not a reason to read someone's weight, and the app promises it is hidden.
- Not joined yet: instead of tiles and rows, "Mara hasn’t joined yet.", "Invite sent 4 days ago" and `rush` **Send it again** → `resendInvite`; 409 (joined meanwhile): reload.
- `line` **Remove member** → below. For yourself or the last admin the button is disabled with its `why`: "That’s you." / "You need at least one admin."

### `removemember`

`ask` `face-shock`, "Remove Nia?", "This deletes Nia’s account, with 148 workouts and every rank. It can’t be undone.", yes "Remove Nia", no "Keep Nia", `danger`. Not joined: "This takes back Mara’s invite." No workouts: leave that part out. Yes: a second step only when they have workouts: `Dialog` with `TextField` "Type Nia to confirm". Then `deleteUser` → `/admin/members` with `replace`, toast "Nia is removed." `canRemove` is asked again just before, on fresh data. **The server checks nothing today**, so the phone is the only guard: the contract has the server's.

### `invite`, parent `/admin`

`Say pose="wave"`: "Fresh rivals. I like it." `TextField` "Email" (trimmed, lower case, looks like an address), "Name" (60). "Start them on a plan" → plan picker of F-A9, given out after the invite with the returned `userId`; the row comes with F-A9.

- `foot` **Send invite** → `inviteUser` → `/admin/members?show=invited`, toast "Invite sent to Mara." 409: under the email "They’re already in." and, when the address is in the list, a small **See them**. Invited before and not joined: the server sends a fresh one; toast "Sent again. The old link stopped working."
- `useUnsavedGuard`. "Invite another" isn't there; the list has the button.

### `insights`

- "Compare" and chips: chosen people, 2 to 4, each with a colour from `['#FFD166', '#C9C4F4', '#8FD3B6', '#F2A07B']` that stays with the person, and **Add** → a `Sheet` with search and `CheckRow`s. Remove by tapping a chip. Starts with the two who trained last. Kept in the address `?who=2,5`.
- `adminApi.compare(ids)`. `Card` "Big three, estimated max": per lift a bar per person, `useFormat().weight`, "–" without data; longest bar = the biggest of that lift. The name is written beside each bar: colour alone says nothing. `ink` text on the bars.
- `Card` "Lifted per week": `Line` per person isn't in the kit; a small table, 8 weeks, a column per person.
- One person or none who ever trained: "Pick two people who’ve trained."

## Edge cases

**87** `canRemove`. **88–91** `Loaded` everywhere, "the members", "the numbers". Offline: old answers show, buttons that write say "This one needs a signal." **92** one mail per tap. **93** parents above. **95** at 320 px the four tabs fit: 14 px, no icons. **100** bars have texts. **101** pounds. **102** 1,000 members: `MoreRows`; the server is slow then (it reads every workout), note the seconds.

## Prove it

`node tools/checks/admin.mjs`: both selfchecks.

`bash tools/check.sh quick && node tools/stack.mjs up <your copy>`, 390 px, Ink and Chalk, as `admin@reprush.test`. **No mail leaves this machine:** check that `backend/.env` in your copy has no real `RESEND_API_KEY`; mails are then only written to the log.

1. Overview: tiles against `GET /admin/stats`; the seven bars add up to the heading.
2. Invite `x1@reprush.test`: in Invited; the log shows the mail. Again: "Sent again." `maya@`: "They’re already in."
3. Remove `x1@`: one question. Remove a seeded person with workouts: typing needed; press "Keep".
4. Insights: `maya@` and `arif@`, numbers against `GET /admin/compare`; reload keeps them.
5. As `test@`: `/admin` is "Wrong gym."
6. `/admin/members/99999`: "This person is gone."
7. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Plans (F-A9). Reports and messages (F-A10). Making someone an admin: the app can't, on purpose.

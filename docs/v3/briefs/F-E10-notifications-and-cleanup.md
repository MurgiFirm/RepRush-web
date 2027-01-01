# F-E10: notifications, reactions, a sent routine, and clearing out

**Needs:** F-E1 to F-E9 merged for part 2; part 1 needs F-E0, F-E5 (`/profile/reactions`) and A1 to A4, and can go beside F-E6 to F-E9. Two commits, or two pieces.

**Goal.** One list of what happened while you were lifting, where every line leads somewhere. Then the old screens of squad E go.

**Screens:** `inbox` `reactions` `gotroutine`.

## Read first

`contracts/social.md` part 6: the types, words and routes. `contracts/social-screens.md`: `notificationsApi`, `postsApi.myReactions`. Design: `screens-b.js` 26; `screens-c.js` 119, 135. The bell is in A3's `TopBar`.

## Part 1

### `inbox`, `/notifications`, parent `/home`

- `BackBar` "Notifications". Groups "New", "Today", "This week", "Earlier", each a divided `Card` of `ListRow`s, `usePaged`.
- In front, by type: a person's `Avatar` 48 for request, accepted, reaction, comment, tag, routine, trained, passed; `face-grit` 52 for streak; `RankPlate` 48 for slipping; icon box `list` for quests; `Logo` for news. Title in 700, body and `ago` in `t-s text-mute`. Unread: a `rush` dot and ", new" for screen readers.
- Tap → `href`, from the contract. Streak → `/workout`, passed → `/friends?tab=boards`, slipping → `/ranks?tab=lifts` (the design says Ranked lifts; the contract said `/ranks`), quests → `/profile/quests`. A `href` that doesn't start with one `/` is not a link.
- Opening marks as seen: `seen(at of the newest shown)` after 1 s on screen, once. The dots stay until the page is left, so you can see what was new. The bell is 0 at once.
- Something that has gone since: the page it leads to says so by itself.
- Empty: `sleep`, "All quiet.", "When friends react, pass you or send something, it lands here.", "Find friends" → `/friends/add`.
- **The bell:** squad A's `TopBar` shows `badge`. Give A `useUnread(): number` in `lib/use-unread.ts`: `notificationsApi.unread()`, shared, asked again when the page comes to the front after 60 s and after `seen`. "9+" is the kit's.

### `reactions`, `/profile/reactions`, parent `/profile`

`ChipRow` "Got 57", "Gave 27", `?show=gave`. Rows: `Avatar` 44, name, "On your leg day" or, for the ones I gave, "On Omar's push day", with `ago`; the reaction at the end, drawn as in F-E1. → `/friends/post/<sessionId>`. 20 at a time. Empty: "No reactions yet.", "Post a workout and give them something to look at.", "Start a workout" → `/workout`; gave: "You haven't reacted to anyone.", "See the feed" → `/friends`.

### `gotroutine`, `/friends/routine/[id]`, parent `/notifications`

`Avatar` 64 and a `Bubble` with their note, or "Try this one." without. "Nia's leg day" in `t-d1`, "5 lifts, about 65 min" (left out when unknown); the lifts; "You get your own copy. Nia's stays as it is." `foot`: "Add to my routines" → `/profile/routines`, toast "Leg day is in your routines."; "No thanks" `line` → `/friends`, no toast, they aren't told. Already added: "You've got this one.", "Open my routines". `null`: "This routine isn't here any more." The list of lifts is the one F-E4 shows for `sharedroutine`: whoever comes second moves it to `components/social/routine-preview.tsx`.

While it is sample data, "Add" can't really add it. So with sample data only, the toast says "Sample: nothing was added." Mark that line with `SAMPLE:` too.

## Part 2: clearing out

Only when `grep` shows no user left, one commit each:

- `components/social/feed.tsx`, `components/profile/profile-card.tsx`, `profile-link.tsx`, `components/ui/image-cropper.tsx`, `components/ui/share.tsx`, `components/layout/streak-sheet.tsx`, `components/progress/*`.
- `app/(tabs)/profile/`: `edit header quests reactions statistics store` and the parts of `old-page.tsx` that show them. The panels of A, B and D stay until their pages exist; their names come out of `[...old]`'s list as they land.
- `socialApi`, `leaderboardApi`, `achievementsApi`, `profileApi.publicProfile`, `profileApi.store`, `buy`: delete what nobody calls. `lib/offline/social.ts` still uses `socialApi.react`; squad D's F-D0 uses `socialApi.friends`.
- Old links in other squads' files (`/profile?view=…` in Home, Workout, the shells): list them in your report, don't edit them. They redirect.

## Edge cases

**61** nobody blocked is in the list. **66, 69** a post or person that is gone. **76** paging. **88–91** "your notifications", "your reactions". **93** arrow and phone Back. **100** each row reads as one sentence. **101** weights in the text: the sample has kilos; the server's words will follow the unit, so don't rebuild text on the phone.

## Prove it

1. Every row of the sample: tap, the page exists and is the right one, Back returns to the same place in the list.
2. Bell 3 → open → 0. Leave and come back: no dots.
3. `reprush.sample` = `empty`, then `fail`.
4. Reactions: both numbers match `GET /social/reactions/mine`.
5. After part 2: `bash tools/check.sh`; robot over all of squad E: `--squad E`: no dead taps, no console errors, no old screen left; all 13 old `?view=` links still open something.

## Not in this piece

Notification switches and push (A). The real list (P1-E5, parked).

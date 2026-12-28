# F-E4: someone's profile, privacy, shared links

**Needs:** F-E1 (`safety.tsx`), F-E0, A1 to A4. The two public pages sit outside `(tabs)`, so they don't wait for `AppFrame`.

**Goal.** One page per person that shows each visitor only what they may see, the tools to keep someone away, and links that work for people without an account.

**Screens:** `public` `friendmenu`, new `lockedprofile` `guestprofile` `sharedroutine` `privacyset` `blocked`.

## Read first

`contracts/social-screens.md`: `PublicProfile`. `contracts/social.md` part 2, the table. Design: `screens-b.js` 59, `screens-c.js` 118, 119 (use `gotroutine`'s layout for the shared routine). Old code to replace: `app/u/[username]/page.tsx`, `app/routine/[code]/page.tsx`. The old routine page uses `sets` as a number; the server sends a list.

## Files

The two pages above, rewritten in place, outside `(tabs)` because they open signed out. `app/(tabs)/settings/privacy/page.tsx`, `app/(tabs)/settings/blocked/page.tsx`. `components/social/person-menu.tsx`. `lib/next-path.ts` with `safeNext` and `joinHref` as in `contracts/account.md`, unless squad C has already added it.

## `public`, `/u/[username]`

`BackBar` with the name, parent `/friends?tab=list`, `end` `more` "Options" → `friendmenu`.

1. `Portrait` 210, on their banner if they have one. 2. Name in `t-d1`, "Title: Squat Goblin", `RankPlate` 76; bio under it, three lines, then "More". 3. `TileRow`. 4. Their medals, three at most. 5. What fits the visitor:

| Visitor | Tiles | Then | `foot` |
|---|---|---|---|
| Friend | Streak, Workouts, Medals | live dot and "Training now", or "Trained today"; "You against Nia" | "Challenge Nia" → `/friends?tab=boards` |
| Stranger | Best streak, Workouts, Level | | "Add Nia" → toast "Asked Nia to be friends.", the button becomes "Asked" |
| They asked me | as stranger | "Nia wants to be friends." | "Accept", "No thanks" `line` |
| I asked | as stranger | | "Asked", `line`; tapping asks "Take back your request?" |
| Me | as friend, without "Training now" | "This is how your friends see you." and a `ChipRow` Friends, Everyone else | "Edit profile" → `/profile/edit` |

- "You against Nia": three rows, mine left, theirs right, the higher one in `done-text`, equal both plain, a missing one "–". Weights through `useFormat`. For screen readers "Squat: you 110 kg, Nia 117.5 kg".
- `lockedprofile`: portrait, name and title, then `lock` and "Nia keeps this private.", "Friends can see workouts, ranks and medals." Same `foot`. No plate, tiles or medals.
- `guestprofile` (signed out): the stranger's version; no BackBar arrow, the `Wordmark` in its place; no menu. `foot`: "Join RepRush" → `joinHref('/u/nia')`, and "I have an account" `line` → `joinHref('/u/nia', 'login')`. Afterwards they come back here.
- `null`: `EmptyState` `face-shock`, "Nobody here.", "This link doesn't lead to anyone. They may have changed their username.", button "Find someone" → `/friends/add`, signed out "Go to RepRush" → `/welcome`. The same for a wrong name, a blocked person and an admin. Never say which.

## `friendmenu`, a `Sheet` with their name

| Row | Shown to | Goes |
|---|---|---|
| Share Nia's profile | all | share sheet, or copied |
| Tell me when Nia trains (`SwitchRow`) | friends | changes at once |
| Compare lifts | friends | closes and scrolls to "You against Nia" |
| Report Nia | all but me | `reportsheet` |
| Block Nia | all but me | `blockask` → `/friends?tab=list` |
| `Button line` Remove friend | friends | asks "Remove Nia?", "You'll stop seeing each other's workouts. They aren't told.", yes "Remove Nia", no "Keep Nia", `danger` → `/friends?tab=list`, toast "Nia isn't a friend any more" |

On my own profile the menu has only Share, "Share my profile".

## `privacyset`, `/settings/privacy`, parent `/settings`

`BackBar` "Privacy and safety". No Rep: this page is serious.

- Group "Who sees you": **Private profile** "Only friends see your ranks, medals and workouts. Others can't find you unless they type your whole username." **Show "Training now"** "Friends see when you're working out."
- Group "Your posts": **Hide my bodyweight** "Leaves it out of posts, comparisons and pictures." **Let friends tag me** "You can always take a tag off."
- Row "Blocked people", with the number → `/settings/blocked`.
- Under it, small: "Strangers never see what time you train."

Defaults: off, on, on, on. Settings is squad A's page: ask them for a row "Privacy and safety" under Account. `editprofile` (F-E5) also links here, so it can be reached before that.

## `blocked`, `/settings/blocked`, parent `/settings/privacy`

`PersonRow`s, not tappable, each with "Unblock" (`line small`). Asks "Unblock Leo?", "You can find each other again. You won't be friends until one of you asks.", yes "Unblock", no "Keep blocked". Toast "Leo is unblocked." Empty: `EmptyState` `idle`, "Nobody blocked.", "If you block someone, they show up here."

## `sharedroutine`, `/routine/[code]`

Signed in: `BackBar` "Shared routine", parent `/profile/routines`. Signed out: the `Wordmark`.

- `Avatar` and a `Bubble` "Omar shared this with you."; name in `t-d1`; "4 routines, 21 lifts". A `Card` per routine: name, then its lifts with "5 sets of 5" or "3 sets of 8 to 10". **No weights and no notes** from the owner.
- "You get your own copy. Omar's stays as it is."
- `foot` signed in: "Add to my routines" → `/profile/routines`, toast "Added. It's yours now." Mine: "This is yours" and "Open my routines". Signed out: "Join and take it" → `joinHref('/routine/CODE')`; "I have an account" `line`. After joining they come back and tap Add themselves.
- `null`: "This link has run out.", "The owner stopped sharing it, or it was mistyped.", "See my routines", signed out "Go to RepRush".

## States

Bones: portrait, line, three tiles. Error: "this profile", "this routine". Offline: a profile seen before shows; buttons say they need a signal.

## Edge cases

**35** names. **59 in tone:** no comment on bodies. **61** both ways, from the menu. **62** report. **64, 65** nothing about bodyweight, times or "Training now" for a stranger: look in the page's data, not only at the screen. **67** the tag switch. **73, 74, 75** above. **95** tiles at 320 px. **101** versus in pounds.

## Prove it

1. Six visitors: Maya (friend), Priya (asked me), Sakib (I asked, and private), yourself, signed out, `/u/nobody`. A picture of each, Ink and Chalk.
2. Signed out on `/u/mayalifts`: `document.body.innerText` and `__NEXT_DATA__` have no bodyweight, Spark, minutes, streak of today or join date.
3. Block Maya from her profile: you land on the list, she's gone from list, feed, search, boards' names; `/u/mayalifts` says "Nobody here." Unblock: found by search, not a friend.
4. Signed out `/routine/DEVPPL`: the routine, then "Join and take it" carries `next`. `/routine/NOPE12` signed in: run out.
5. Every switch: flips, stays after leaving and coming back; with `reprush.sample=fail` flips back and says why.
6. Robot: `--only public,friendmenu`, and with `--as none` for `/u/mayalifts`. `bash tools/check.sh`.

## Not in this piece

Editing my own profile (F-E5). Admin's side of reports (A). Sending a routine (B).

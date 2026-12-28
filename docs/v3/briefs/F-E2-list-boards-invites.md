# F-E2: friends list, boards, invites

**Needs:** F-E1 (it made the tab), A1 to A4.

**Goal.** Finish the Friends tab: who your friends are, who's ahead, and a reason to bring one more.

**Screens:** `friends` `nofriends` `boards` `invites` `claimcode` `claimed`.

## Read first

`contracts/social-screens.md`: `peopleApi`, `rewardsApi`. Design: `screens-b.js` 57, 58, 61–63, 72; `screens-c.js` 114; `preview/friends.png`. Old code to replace: `friends/old-tabs.tsx`. `frontend/src/lib/referral.ts`: the code kept from an invite link.

## Files

`app/(tabs)/friends/list.tsx`, `boards.tsx`, `invites.tsx`; delete `old-tabs.tsx`. `components/rewards/quest-card.tsx` and `reward-moment.tsx`: F-E6 uses both.

## `friends` and `nofriends`, `/friends?tab=list`

- One `Card` of `PersonRow`s, divided: `Avatar` 48 with `live` when training now, name, sub, `RankPlate` 42. Sub: "Training now", "Trained today", "Trained yesterday", "3 days ago", over 30 days "A while ago", and `@username` when `trained` is null. Order: training now, then newest first, then name. Row → `/u/<username>`.
- Over 8 friends a `SearchField` "Search your friends" filters on the phone. Nothing found: "No friend called “xyz”."
- 20 at a time, cut on the phone, `MoreRows`.
- Under the list: `Button` "Add a friend" → `/friends/add`; `Button line` "Requests (1)" → `/friends/requests`, the number is incoming ones, "Requests" when there are none.
- `nofriends` replaces the list, and the feed too when I have no friends and no posts: `EmptyState` `sad`, "Just us, then.", "Lifting's better when someone's trying to beat you. Bring a friend and you both get 100 Spark.", "Add a friend" → `/friends/add`. With an incoming request, its Requests button shows here too.

## `boards`, `/friends?tab=boards`

- Two `ChipRow`s: Friends, Everyone (no country, decision 8); then Bodyrank, LP this week, Volume, Streak. Start: Friends and LP this week. The choice is in the address (`&who=&by=`, `replace`).
- With 3 or more people: the podium, second, first, third, blocks 92, 128 and 66 high, `Avatar` 76, 92, 76, the first in `rush`. Long names "…" under the face. Then a `Card` of `BoardRow`s from 4 on. Fewer than 3: only rows.
- Values: Bodyrank `rankLabel(rank)`, and `predicted` people "Not placed yet"; LP "592 LP"; Volume `useFormat().volume`, with "Last 30 days" under the chips; Streak "8 days". Never the server's `display`.
- My row has `me`. When I'm further down than what is loaded, my row sticks above the tab bar with a small gap until I scroll to it.
- Row → `/u/<username>`; mine → `/profile`; "Private lifter" is not tappable.
- Only me on Friends: my row, then "A board of one. You're winning." and "Add a friend". Nobody with a number on Everyone: "Nobody's scored this week yet."

## `invites`, `/friends?tab=invites`

- Red hero `Card`: "Recruit a rival.", "You both get 100 Spark.", Rep `run` 128. Tapping it shares my link (below).
- Three `QuestCard`s from `invite().quests`: "Bring 1 friend", sub "Leo joined", or "2 of 3"; XP and Spark from the data. Claim → `claimed`.
- "Got someone's code?" with a field-looking button "Type it here" → `claimcode`. When a code was used: "Omar brought you here." instead, no button.
- **Share my link:** `navigator.share({ title: 'RepRush', text: 'Train with me on RepRush.', url })`; if there is none, copy and toast "Link copied". A share the person cancels says nothing.

## `QuestCard`, `claimed`

`QuestCard { quest; title?; sub?; icon; onClaim }`: claimable has a `rush` border and a small "Claim"; taken says "Done"; otherwise "2 of 3". `Progress` green when full. "100 XP" and `Money`. Volume quests count in the person's unit.

`RewardMoment { spark; xp?; title?; onClose }`: `Moment` `orange`, Rep `cheer` 300 on rays with the Spark icon 48 and "+25" in `t-d0`; "Payday."; "And 100 XP on top. You're basically rich." (without XP: "Spend it on something silly."). Foot: "Nice" closes to where it was opened; "Spend it", `line` → `/profile/store`. Call `statsChanged()` after every claim. `waiting` answers: no Moment, toast "Saved. It pays out when you're back online.", card says "Waiting for signal". A second claim or another phone: toast "Already yours.", reload (case 77).

## `claimcode`, a `Sheet` over invites, "Friend's code"

`Say` `wave` "Who sent you? They get paid. So do you." `TextField` "Code", capitals, spaces and dashes dropped, 6 letters. Prefilled from `lib/referral.ts`. "Claim it" off until 6. Errors under the field, from `sayNo`. Success → `RewardMoment` with 100 Spark, title "You and Omar both got paid."; close → Invites, where the code row now names them; it also sent Omar a friend request, so say in the body "And we asked Omar to be your friend." The codes on the server have 6 letters without a dash; the design's `OMAR-7X1` is only a drawing.

## Edge cases

**35, 102** names and numbers on one line. **51-like ties:** the server's order is kept. **61** a blocked person on Everyone keeps the place as "Private lifter". **75** own code. **76** zero, one, 500: test the list by repeating the sample 100 times. **77** claims. **88–91** `Loaded` with "your friends", "the board", "your invites"; offline: claiming queues, codes need a signal.

## Prove it

1. Both boards, all four numbers, kilos and pounds: no "🔥" and no "kg" in pounds.
2. Claim "Bring 1 friend": +25, the top bar goes up by 25. Double-tap Claim: one Moment, one payment. Reload: "Done".
3. Code `NOPE12`, my own, empty: the right words, the text stays.
4. Offline claim: the toast; online again: paid once.
5. A new account from `/sign-up` has no friends: `nofriends` on both tabs, and a board of one.
6. Podium at 320 px with a 60-letter name and 200% text. Robot: `--only friends,nofriends,boards,invites,claimcode,claimed`. `bash tools/check.sh`.

## Not in this piece

Finding people and requests (F-E3).

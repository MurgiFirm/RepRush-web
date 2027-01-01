# F-E1: feed, Discovery and the post

**Needs:** F-E0, A1, A2, A3, A4, F-D1 (`BodyMap`), and squad A's `AppFrame` in `(tabs)/layout.tsx`; with the old layout every page would have two top bars.

**Goal.** The Friends tab opens on a feed worth reading, and a post can be reacted to, talked under, hidden, reported and taken down.

**Screens:** `feed` `discover` `post` `reacted` `mypost`, new `theirpost` `commentmenu` `editcaption` `reportsheet` `blockask`.

## Read first

`contracts/social-screens.md` and `kit.md`. SCREENS.md, those ids. Design: `docs/brand-anime/round-3/build/screens-b.js` 53–56 (`post`, `feed`), `screens-c.js` 110 (`discover`), 116–117 (`reacted`, `mypost`); picture `preview/friends.png`. Old code you replace: `app/(tabs)/friends/page.tsx`, `components/social/feed.tsx` (its offline reaction handling is right, keep that logic).

## Files

| New | |
|---|---|
| `app/(tabs)/friends/page.tsx` | the tab: top bar, four tabs, `?tab=` and `?feed=` |
| `app/(tabs)/friends/old-tabs.tsx` | the old List, Boards and Invites, moved unchanged. F-E2 deletes it |
| `app/(tabs)/friends/post/[id]/page.tsx` | the post |
| `components/social/post-card.tsx`, `discover-grid.tsx`, `reactions.tsx`, `post-menus.tsx`, `comments.tsx` | |
| `components/social/safety.tsx` | `ReportSheet`, `askBlock(person)`. F-E4 uses them too |

## The tab

`Screen title="Friends"`, `top`: `TopBar` with `action={{ icon: 'help', label: 'How ranks work' }}` opening D's `rankhelp` sheet; if it isn't in your copy, leave `action` out so the bell shows. Then `SegmentedTabs` with `href`: Feed `/friends`, Friends `/friends?tab=list`, Boards `/friends?tab=boards`, Invites `/friends?tab=invites`. An unknown `tab` is Feed. Under Feed a `ChipRow`: Friends `/friends`, Discovery `/friends?feed=discovery`, both with `replace`.

- `feed`: `usePaged('social/feed/friends', …)`, `PostCard`s 16 apart, `MoreRows`. **Empty:** when I have no friends, F-E2's `nofriends`; until then `EmptyState` with the same words. With friends but no posts: pose `sleep`, "Quiet in here.", "Nobody's posted yet. Finish a workout and go first.", button "Start a workout" → `/workout`.
- `discover`: two columns. **No photos (decision 7):** the picture area is a front `BodyMap` of the muscles worked, height 124, on `raise`. Under it face, name, and the caption on one line; no caption: `workoutName`-style words from the muscles, "Chest and triceps". `biggerDiscoveryPosts` on: `PostCard`s instead. Empty: pose `idle`, "Nothing here yet.", "Posts you share with everyone show up here."
- Tapping a card → `/friends/post/<id>`.

## `PostCard`

`Card` with: `Avatar` 48, name, `ago(completedAt)` or `day(day)` when there is no time, `RankPlate` 42; caption; three numbers in `t-d3` with `t-s text-mute` labels: `mins` Time, `volume` Volume, and `prs` "Record"/"Records", or `sets` "Sets" when there are none; `BodyMap` front 124 on the right, `main` for share ≥ 0.2, else `helper`, and `label` in words. "With Omar and Yuki" under the caption when tagged. Me: "You".

**Reaction row:** Fire 🔥 (`Flame`) and Strong 💪 (`Glyph biceps`) always, any other of 👏 Respect, 😤 Grit, 🐐 GOAT that has a count (as emoji), then comments (`msg` and the number), then a plus chip "Another reaction" that opens a small `Sheet`, "React", with all five as `OptionList`. Mine is `on`. Tap mine: off. Tap another: swaps. The number changes at once; `queueReaction` sends it. Each chip's name for screen readers: "Fire, 12, yours". The comment chip → the post, with the field focused (`#say`).

A chip inside a card must not open the post: neighbours, not nested, as in A2's `Card`.

## `post`

`BackBar` title "Nia's workout" or "Your workout", parent `/friends`, `end`: `heart` "Who reacted" and `more` "Options". The card without its tap, then the exercises as one line of text, then comments: `Avatar` 40 and a `surface` bubble of radius 16 with name, text, `ago`. Text is plain text, never HTML; links are not links; it wraps anywhere, so a 500-letter word can't push the page wide. The name opens `/u/<username>`. The newest 20 show; "Show earlier comments" above them.

- `foot`: `TextField` label "Comment", placeholder "Say something nice. Or don't.", `max` 500, `lines` 3 growing, and `Button` "Send", off while blank. Sending: the field empties, the comment shows greyed. It fails: it leaves the list, **the text comes back into the field**, and under it "Didn't send. Your words are still here." with "Try again". If new text was typed meanwhile, the failed one stays above as its own line with Try again. Offline: Send says "Comments need a signal." Leaving with text asks (`useUnsavedGuard`).
- No comments: "No comments yet. Somebody has to start."
- `data: null` on opening: `EmptyState` `face-shock`, "This post isn't here.", "It may be private or deleted.", "Back to friends" → `/friends`. `null` when the post **was** shown a moment ago, or a tap says so: toast "This post is private now", then the same screen with that as its title (case 66).

## The sheets

| Sheet | Rows and where they go |
|---|---|
| `reacted` "14 reactions" | Chips All, then "Fire 12" for each that has any. `PersonRow` with the reaction at the end, not tappable. None: "Nobody yet." |
| `mypost` "Your post" | Edit caption → `editcaption`. Who can see it, sub "Friends" → squad B's `privacy` sheet; until it exists, an `OptionList` of Everyone "Shows up in Discovery", Friends "Just your friends", Only me "Still counts for ranks", with Save. Share as a picture → `/share/workout/<id>`. `Button line` "Delete post", then "Deleting the post keeps the workout." Asks: "Take this post down?", "Its comments and reactions go. The workout stays in your history.", yes "Take it down", no "Keep it", `danger` → `/friends`, toast "Post deleted. The workout's still yours." |
| `editcaption` | `TextField` "Caption", `max` 300, `lines` 4, Save, `dirty`. Empty is fine. Closes to the post |
| `theirpost` "Nia's post" | See Nia's profile → `/u/…`. "Remove my tag" when I'm tagged → toast "You're not tagged any more". Report this post → `reportsheet`. Block Nia → `blockask` |
| `commentmenu` "Comment" | Mine: "Delete comment", gone at once, toast "Comment deleted" with Undo; the call goes out after 5 s or when leaving. On my post, someone else's: "Remove comment", the same. Not mine: "Report this comment", "Block Leo". Opened by a 44 px `more` on each comment, never only by a long press |
| `reportsheet` "Report this post" / "comment" / "Report Nia" | `OptionList` of reasons. Send off until one is picked. After picking, a field "Anything to add?", optional, `max` 500. Under it "They won't know it was you." For a person also "This blocks them too." Send → the thing disappears, sheet shows Rep `clipboard`, "Got it. We'll take a look.", "You won't see it again." and Done. **Three taps: Report, reason, Send** |
| `blockask` | `ask`: pose `face-grit`, "Block Leo?", "You won't see each other anywhere in RepRush, and you stop being friends. They aren't told.", yes "Block Leo", no "Never mind", `danger`. Then toast "Leo is blocked." From a post or profile → `/friends`; from a comment it stays, without Leo's comments |

After a report on a post: → `/friends`. On a comment: stays.

## States

Loading: card-shaped `Bone`s, 2 of them; for a post, the card and three lines. Error: `Loaded` with "the feed", "this post", "the comments"; the post stays readable when only comments fail. Offline: the saved feed and post show; reacting works; comment, edit, delete, block and report say "This needs a signal."

## Edge cases

**35** long names end in "…". **61, 62** above. **63** the privacy row shows the truth. **66** above. **69** a deleted author is "Deleted lifter", no link. **70** plain text, 500, blanks refused, a script shows as letters. **71** ten fast taps end on the last choice, offline too. **72** the text comes back. **76** paging. **92, 93, 94** kit. **101** volume in pounds.

## Prove it

`node tools/stack.mjs up e`, as `test@reprush.test`, 390 and 320 px, Ink and Chalk; pictures beside `preview/friends.png`.

1. Tap Fire twice, then Strong, reload: Strong is on. Offline: tap Fire, go online, reload: Fire.
2. Comment `<img src=x onerror=alert(1)> https://a.b`: shown as letters. 500 letters without a space: no sideways scroll. Only spaces: Send stays off.
3. Block the API address in DevTools, send a comment: the text is back. Unblock, Try again: it's there once.
4. Report a comment in three taps: it's gone. Block its author: gone from feed, comments and search.
5. Scroll to the 45th post, open it, go back with the arrow and with the phone's Back: same place both times.
6. Open `/friends/post/<id>` in a new tab, press the arrow: `/friends`. `/friends/post/999999` and `/friends/post/abc`: "This post isn't here."
7. `localStorage['reprush.sample']='fail'`: Report says it didn't send and keeps the choice.
8. `node tools/robot/robot.mjs e --only feed,discover,post,reacted,mypost`: no dead taps, no console errors. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Friends list, boards, invites (F-E2). Profiles (F-E4). Tag picking, the share picture (B).

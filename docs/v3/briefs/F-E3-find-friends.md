# F-E3: finding people and requests

**Needs:** F-E0, A1 to A4. **Beside:** F-E1, F-E2, F-E5 to F-E9.

**Goal.** From "I know someone who lifts" to friends in a few taps, with a clear answer at every step.

**Screens:** `addfriend` `finduser` `nouser` `requested`. Also the sample behind squad B's `tag` sheet.

## Read first

`contracts/social-screens.md`: `peopleApi`. Design: `screens-b.js` 60; `screens-c.js` 20 (`search`), 111–113; `preview/friends.png`, "Finding people".

## Files

`app/(tabs)/friends/add/page.tsx`, `app/(tabs)/friends/requests/page.tsx`, `components/social/friend-button.tsx`, `components/social/share-link.ts` (`shareLink({ url, text })`: the phone's share sheet, else copy; F-E2 may already have it inline, then move it here).

## `addfriend`, `/friends/add`

`BackBar` "Add a friend", parent `/friends?tab=list`.

- `SearchField` "Search a username", `recent="people"`. The first search goes to `/friends/add?q=nia`, later ones replace it. From 2 letters.
- `Card`, centred: "Your code", the code in `t-d1` with wide letters, read out letter by letter for screen readers. "Copy" (`line`, `copy`): copies the code, the label is "Copied" for 2 s. "Share" (`chalk`, `share`): shares my invite link, "Train with me on RepRush."
- Rep `wave` 250, 150 on a short phone. `foot`: "Send an invite link" → `/friends?tab=invites`.
- The code can't load: the card shows "Couldn't load your code. Try again"; search still works.

## `finduser` and `nouser`, `/friends/add?q=`

`BackBar` "Find someone", parent `/friends/add`. The field holds `q` and has the focus; clearing it → `/friends/add`.

- One `Card`: `PersonRow` with name, sub "@nia_squats, 3 friends in common" ("1 friend in common"; none: only the name), no rank. The row → `/u/<username>`. The button is its neighbour, not inside it.
- `FriendButton`, by `status`: none "Add" (`rush small`); incoming "Accept"; outgoing "Asked", quiet, → `/friends/requests`; friends "Friends", not a button.
- **Add** changes to "Asked" at once and goes to `/friends/requests` with toast "Asked Nia to be friends." If the answer is `accepted`, they had already asked: go to `/friends?tab=list` with "You and Nia are friends now." It fails: the button goes back, toast from `sayNo`.
- Order as the server sends it, but an exact username first. 20 at most; then "Can't see them? Type more of the name."
- A new search while the old answer is on its way: only the newest counts. Keep the old rows until then, no flicker.
- `nouser`: `EmptyState` `face-shock` 230, "Never heard of them.", "Check the spelling, or send them an invite instead.", `foot` "Send an invite link" → `/friends?tab=invites`. One letter: "Keep typing, one more letter." Offline: "Searching needs a signal."
- You never find yourself, blocked people or admins. Searching your own username: `nouser` with "That's you." as title and "Your friends can find you by this name."

## `requested`, `/friends/requests`

`BackBar` "Requests", parent `/friends?tab=list`.

- "Want to be friends": per person a card with `PersonRow` (sub "@priyad, Gold III") → `/u/<username>`, then "Accept" (`rush small grow`) and "No thanks" (`line small grow`). One red button per person is right here.
- **Accept** → `/friends?tab=list`, toast "You and Priya are friends now." With more requests waiting: stay, the card leaves, same toast. **No thanks**: the card leaves, no toast, nothing is sent to them.
- "Waiting on them": `PersonRow`, sub "Asked today" with `day(since)`, "Cancel" (`line small`): leaves at once, toast "Request taken back" with Undo, which asks again.
- They took it back, or it's already accepted on another phone: the card leaves, toast from `sayNo`, never an error page (case 68).
- Nothing in either: `EmptyState` `idle`, "Nobody's waiting.", "When someone asks to be friends, they show up here.", "Add a friend" → `/friends/add`. One group empty: leave its heading out.

## For squad B's `tag` sheet

In `people.ts`: `taggable()` → friends as `PersonCard[]` with no photo, saved with `writeMine('reprush_taggable_v1', …)` so it opens offline, and `setTags(sessionId, userIds)`, `// SAMPLE: PUT /social/posts/:id/tags`, in memory, read by `postsApi`. B's F brief calls these two; `queueTags` replaces `setTags` when the server can store it.

## Edge cases

**35** Bangla and 60-letter names. **36** a leading `@` works. **61** blocked people are never found. **68** both ways at once, twice, cancelled in flight. **75** own name. **76** 500 friends: the search is on the server. **92** double tap on Add asks once. **93** the arrow on a cold link.

## Prove it

1. `pri`: Priya with "Accept". `sak`: Sakib with "Asked". `may`: Maya, "Friends". `zzz`: `nouser`. `@mayalifts`: Maya.
2. Type `m`, `ma`, `may` quickly: DevTools shows one request; on a slow connection the rows never jump back to an older search.
3. Reload on `?q=may`: the same results. Arrow: `/friends/add`. Arrow: the list.
4. In a second browser accept as Priya what you decline here at the same moment: no error screen on either side.
5. Offline: every button says what it needs. Robot: `--only addfriend,finduser,nouser,requested`. `bash tools/check.sh`.

## Not in this piece

Invites and codes (F-E2). The person's page (F-E4). Finding friends in the phone's contacts: not planned.

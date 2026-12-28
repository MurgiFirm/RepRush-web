# F-E7: store, my stuff, titles

**Needs:** F-E5, F-E0, A1 to A4 (`lib/skins.ts` and `useTheme` come with A1). **Beside:** F-E3, F-E4, F-E6, F-E8 to F-E10.

**Goal.** Spend Spark, see it, wear it, in three taps, with no way to pay twice or be surprised by the price.

**Screens:** `store` `buy` `bought` `poor` `inventory` `titles`.

## Read first

`contracts/social-screens.md`: `storeApi`. `contracts/settings.md`, "Theme". Design: `screens-b.js` 75; `screens-c.js` 128–132; `preview/profile.png`. Old code: `profile/store.tsx`.

**Real today:** titles, borders, banners, the balance. **Sample:** themes, lifters, earned titles. A sample buy is in memory only and the top bar keeps the server's number; that is expected.

## Files

`app/(tabs)/profile/store/page.tsx`, `inventory/page.tsx`, `titles/page.tsx`; `components/store/{item-tile,buy-flow}.tsx`.

## `store`, `/profile/store`, parent `/profile`

- `BackBar` "Store", `end` `Money` with the balance.
- Hero `Card` in red: "Night Gym", "New theme, level 13", `Money 600`, a small preview drawn from its swatch, no photo → `buy`. When owned, the hero is the dearest thing I don't have; when I have all: "You own the place.", no tap.
- `ChipRow`: Themes, Lifters, Borders, Titles, **Banners** (added: people already own some, and "Get more" needs somewhere to go). `?tab=borders`, `replace`.
- Two-column grid of tiles. Preview: theme from `SKINS[].swatch`, lifter `Portrait` 92, border around my own `Avatar`, title as its words, banner as its `paint`. Under it the name and one of: price with the Spark icon; "On" (in use); "Yours"; "Free"; `lock` "Level 13".
- Cheapest first; what I own last. Tap: not owned → `buy`, or `poor` when the balance is short; owned → `/profile/inventory` on that tab; a theme I own is put on at once, toast "Ink is on".

## `buy`, `poor`, `bought`

- `buy`, `Sheet` with the name: a big preview (theme: a little screen in its colours, so you see it before you pay), one line of text, "Price", "You'll have left", `foot` "Buy it". Lines: Iron "Bare metal." and the other notes from `SKINS`; lifter "A new face for your profile."; border "A frame around your picture."; title "Goes under your name."; banner "The colour behind you on your profile." All end with "Yours for good."
- Level too low: no price rows; "Reach level 13 first. You're level 11.", button "See my level" → `/profile/levels`.
- `poor`, `Dialog` `face-shock` 170: "110 Spark short." with the real number; "You can't buy Spark with money. Finish a quest and you'll be closer."; "See my quests" → `/profile/quests`; "Back to the store" `line`.
- **Buy it** locks until answered. "Not enough Spark" from the server: load the balance again and show `poor` with it (78). "Already yours": toast, tile turns to "Yours" (77). No answer: "Didn't go through. Try again."; then load the store first, because it may have gone through, and only offer Buy again if it isn't owned.
- `bought`, `Moment` `orange`: the preview 290 with an `ink` border, "All yours.", "Night Gym is in your stuff.", "Use it now" → puts it on: theme → `/settings/theme` if that page exists, else back to the store in the new colours; lifter, border, title, banner → `/profile`. "Later" `line` → `/profile/store`. Call `statsChanged()`.

## `inventory`, `/profile/inventory`, parent `/profile`

`BackBar` "My stuff". `ChipRow` Lifters, Borders, Titles, Banners; Titles → `/profile/titles`, the others `?tab=`. Grid of tiles 150 high: mine in colour, the one I wear with a 5 px `rush` border and "Wearing this"; not owned: `raise`, `lock`, "In the store" → `/profile/store?tab=…`. **Tap wears it at once**, toast "Leo's on" with Undo. Wearing a lifter while I have a photo asks: "Swap your photo for Leo?", "Your photo is removed.", yes "Use Leo", no "Keep my photo". `foot` "Get more" → `/profile/store` on the same tab. Failing puts the old one back and says so.

## `titles`, `/profile/titles`, parent `/profile/inventory`

`Say` `face-laugh` "Choose how you'd like to be feared." `OptionList`: owned first, each with how I got it; then locked ones with `lock`: "Reach a 30-day streak", or "In the store, 500 Spark", which taps through to the store. Choosing only selects; "Wear it" saves → `/profile`, toast "You're The Grinder now". Off while the choice is what I already wear. `useUnsavedGuard` isn't needed: nothing typed is lost.

## Edge cases

**77** ten fast taps on Buy: one purchase. **78** spend in another tab first, then buy here. **79** old titles, borders and banners are still owned and worn; old themes are not listed anywhere, and their Spark comes back when the server piece lands. **80** a stored old theme shows as Ink. **35** long names. **88–91** "the store", "your stuff"; offline: look, but buying and wearing say "This needs a signal." Themes I own work offline. **98** previews look right in Chalk. **100** a tile says "Cobalt border, 250 Spark" or "yours".

## Prove it

1. Buy a border for real: Spark drops by its price in the sheet, in the store and in the top bar; it's worn in feed, boards and on `/u/rushtester`.
2. Two tabs, the same item: one pays, the other says "Already yours."
3. Set the network to drop the answer of `POST /profile/store/buy`: afterwards it shows as owned and was paid once.
4. With 100 Spark: `poor` names the right gap for three prices.
5. Every theme: put on, reload, no flash. Every lifter and border on the profile, Ink and Chalk.
6. Robot: `--only store,buy,bought,poor,inventory,titles`. `bash tools/check.sh`.

## Not in this piece

Refunds and the server's new items (P3-E1, parked). The Theme page (A).

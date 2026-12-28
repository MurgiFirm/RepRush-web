# F-E5: the Profile tab, editing, layout, sharing

**Needs:** F-E0, F-D1 (`BodyMap`), A1 to A4 and `AppFrame` in `(tabs)/layout.tsx`. **Do this before F-E6 to F-E10:** it moves the old profile page out of the way, and their pages hang under it.

**Goal.** Your own page: who you are, how you're doing, and one tap to everything that is yours.

**Screens:** `profile` `editprofile` `crop` `layout` `shareprof`.

## Read first

`contracts/social-screens.md`: `meApi`, `storeApi`, `rewardsApi`. Design: `screens-b.js` 67–69; `screens-c.js` 115, 166–172; `preview/profile.png`. Old code: `app/(tabs)/profile/page.tsx` 366–460 (the `?view=` panels), `edit.tsx`, `components/ui/image-cropper.tsx` (keep its crop maths), `components/ui/share.tsx` 25–60 (`Qr`), `lib/image-compress.ts`.

## The old profile, first commit

Squads A, B and D still have panels in the old page. Nobody may lose one while the new pages arrive.

1. `git mv app/(tabs)/profile/page.tsx app/(tabs)/profile/old-page.tsx`; it takes `view: string` as a prop instead of `params.get('view')`. Nothing else in it changes.
2. New `app/(tabs)/profile/[...old]/page.tsx`: shows `OldPage` for `health consumables routines exercises settings feedback feedback-admin store inventory statistics quests medals reactions`; `edit` → `/profile/edit`; anything else: `notFound()`. **A real page always wins over this one**, so when a squad adds `profile/health/page.tsx`, the old panel is gone by itself.
3. The new `profile/page.tsx`: with `?view=x` it replaces itself with `/profile/x`, keeping `from` and `routine`. `statistics` → `/profile/stats`, `consumables` → `/profile/health/supplements` once squad D's page is there. So every old link works.
4. The gear goes to `/settings` when `app/(tabs)/settings/page.tsx` exists in your copy, else `/profile/settings`. Say which in your report.

## `profile`, `/profile`

Not the `TopBar`: a bar with the username in the middle and `gear` "Settings" on the right. It needs `BackBar` without a `parent` (asked of squad A); until then build the bar from an empty 44 px, the title and `IconButton`.

1. `Portrait` 180 on my banner, with my photo if I have one. 2. Name in `t-d1`, "Title: Fresh Meat"; "Edit" (`line small`) → `/profile/edit`.
3. Grid of 12, four across, 60 px icon boxes with `t-xs` labels; three across at 200% text:

| Store `bag` | Quests `list` | Medals `trophy` | Health `heart` |
|---|---|---|---|
| `/profile/store` | `/profile/quests` | `/profile/medals` | `/profile/health` |
| **Routines** `folder` | **Lifts** `dumbbell` | **Stats** `chart` | **Calendar** `cal` |
| `/profile/routines` | `/profile/lifts` | `/profile/stats` | `/profile/calendar` |
| **My stuff** `bag` | **History** `timer` | **Reactions** `heart` | **Share** `share` |
| `/profile/inventory` | `/profile/history` | `/profile/reactions` | `/profile/share` |

  Quests has a red dot when something can be claimed; its name becomes "Quests, 2 to claim".

4. The cards from `meApi.cards()`, in that order, only those that are on:

| Card | Shows | Tap |
|---|---|---|
| Streak | "Best 21"; face 80 with a `Bubble`; `Week` from `streaks.days` | "Best 21" → `/profile/calendar` |
| Level 12 | `Progress`; "149 of 2,742 XP", "Level 12" → next | "Rewards" → `/profile/levels` |
| Last 7 days | `BodyMap` both, 260: `last7` ≥ 0.66 `main`, ≥ 0.33 `helper`, above 0 `light` | "Stats" → `/profile/stats` |
| Medals | the three I show, or my three best, `Medal` 84; none: "Finish a workout for your first." | "All 13" (how many I have) → `/profile/medals` |
| Totals | time, volume, reps for the last 7 days | → `/profile/stats` |
| Routines | how many, "4 routines" | → `/profile/routines` |

  The bubble: 0 days `face-sleepy` "Zero days. Everyone starts there."; 1 to 6 `face-smirk` "3 days. Don't get weird about it now."; 7 and more `face-laugh` "8 days. Who even are you.", always with the real number and "1 day" for one.

5. `Button line` "Rearrange my profile" → `/profile/layout`.

Day one: numbers are 0, the body is grey with "Train something and it lights up here."

## `editprofile`, `/profile/edit`, parent `/profile`

- `Portrait` 150, live while choosing. Four `line small` buttons: Lifter → `/profile/inventory`; Photo → the phone's picker, then `crop`; Border → `/profile/inventory?tab=borders`; Title → `/profile/titles`. **With unsaved text these ask first**, like any other way out.
- `TextField`s: "Display name", 40; "Username", small letters, `check` 3 to 20 of `a-z 0-9 _`, hint "Changing it breaks links you've shared."; "Bio", 200, 3 lines. Errors from `sayNo` land under the right field, the rest stays typed. An unchanged username is never checked.
- With a photo: quiet "Remove photo", asks nothing, toast with Undo.
- "See my public profile" → `/u/<username>`. "Privacy and safety" → `/settings/privacy`.
- `foot` Save: only sends what changed, off with nothing changed. → `/profile`, toast "Saved". Refreshes the top bar and the cached user (`useAuth().refresh`).

## `crop`, a `Sheet` "Your photo"

`react-easy-crop`, square with round corners like `Avatar`, `ink` around it. "Pinch to zoom. Drag to move.", and a slider "Zoom" for mouse and keyboard; arrow keys move the picture. "Use this photo" → saved at 512 px through `photo()`, then back to `editprofile` with the new face. Pick the same picture twice: works twice. Not a picture, broken, or over the limit: toast "That file won't open. Try a JPG or PNG." Fails: the sheet stays, "Couldn't save your photo. Try again." Closing by drag is off here, because dragging moves the picture.

## `layout`, `/profile/layout`, parent `/profile`

`Say` `face-smirk` "Put your best bits at the top." A `Card` of six rows: drag handle (`list`), name, `Switch`. Drag with framer-motion's `Reorder`, from the handle only, so the page still scrolls. **Move up** and **Move down** are real buttons: they show when the row or handle has the focus, and always in a small `more` menu on the row. Screen readers hear "Medals, 2 of 6". Save → `/profile`, toast "Saved"; `useUnsavedGuard`. All off is allowed. Until the server stores it, it is gone after a reload: that is the sample rule.

## `shareprof`, `/profile/share`, parent `/profile`

Chalk card in every theme: `Avatar` 84, username in `t-d2`, QR 200 px `ink` on `chalk` with 4 modules of empty border, "Scan to see my ranks". The link is `<this site>/u/<username>`. `foot`: "Share link" → share sheet, else copy; "Copy link" `line`, "Copied" for 2 s. No username yet: "Pick a username first" → `/profile/edit`. Private profile on: one line, "Your profile is private. People who aren't friends see only your name." → `/settings/privacy`. Move `Qr` to `components/social/qr.tsx`; squad B's share sheet uses it too.

## Edge cases

**35** Bangla name, 40 letters. **36** taken and invalid names. **75** my link opens as mine. **88–91** "your profile". **91** offline: shows; Save says "This needs a signal." and keeps the text. **94** leaving. **96** grid. **99** `Reorder` without springs. **100** move buttons. **102** 1,000-day streak.

## Prove it

1. Beside `preview/profile.png`, Ink and Chalk, 320, 390, 430.
2. Every one of the 12, and all 13 old `?view=` links: a page, never a 404. `/profile/nonsense`: not found.
3. Username `arifh`: "Someone already has that name." with name and bio still typed. Change the bio, tap Title: it asks. Change nothing, tap Title: it doesn't.
4. A 12-megapixel photo: the request is under 300 KB, the new face is in the top bar without a reload.
5. Layout with the keyboard only: Medals to the top, Totals on, Save: the profile follows.
6. Scan the QR from the picture with a decoder, or check it against `qrcode-generator`'s own output for the same text. The border must be there.
7. Robot: `--only profile,editprofile,crop,layout,shareprof`. `bash tools/check.sh`.

## Not in this piece

The pages behind the grid (F-E6 to F-E10, B, D). Settings (A). Deleting old panels (F-E10).

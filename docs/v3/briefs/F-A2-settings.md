# F-A2: Settings, and the four simple pages behind it

**Needs:** kit A1 to A4, F-A1, P1-A6 commit 2 (`usePrefs`, `useLogOut`). **Beside:** every other F-A piece. Merge it before F-A3, F-A4, F-A5 and F-A7: each of those changes one line in `settings/page.tsx`. Frontend only.

**Goal.** One short list where every setting is found, and four pages where a tap changes the app at once. Nothing here has a Save button, and nothing leaves you wondering whether it worked.

**Screens:** `settings` `/settings`, `themes` `/settings/theme`, `units` `/settings/units`, `calprefs` `/settings/calendar`, `otherprefs` `/settings/other`, `logout` (the question, built in P1-A6).

## Read first

- `docs/v3/contracts/settings.md`: "Preferences", "Theme". `docs/v3/contracts/kit.md`: `Group`, `ListRow`, `SwitchRow`, `OptionList`, `ChipRow`.
- `frontend/src/lib/skins.ts`, `lib/theme-context.tsx`: `SKINS`, `useTheme`.
- `contracts/social-screens.md`, `storeApi`: `all()` tells which themes are owned.
- The look, in `docs/brand-anime/round-3/build/`: `screens-b.js` 81, 82; `screens-c.js` 157–159, 165, 180, 181; `preview/profile.png`.

## Build

All pages in `app/(tabs)/settings/…/page.tsx`, each a `Screen` with `BackBar`.

### `settings/page.tsx`

`BackBar title="Settings" parent="/profile"`. Three cards of `ListRow`, a fourth row on its own, one button:

| Card | Rows: icon, title, sub → where |
|---|---|
| 1 | `user` Account → `/profile?view=settings` *(F-A4 changes it)*. `lock` Privacy and safety → `/settings/privacy`. `scale` Units, sub "kg, cm" or "lb, ft" → `/settings/units`. |
| 2 | `globe` Theme, sub the skin's name, "Matches your phone" for `auto` → `/settings/theme`. `bell` Notifications → `/profile?view=settings` *(F-A3)*. `cal` Calendar, sub "Starts Monday" → `/settings/calendar`. `timer` Workout tracker → opens the sheet. `gear` Other settings → `/settings/other` |
| 3 | `msg` Send feedback → `/profile?view=feedback` *(F-A5)* |
| alone | `lock` Admin, sub "Only admins see this" → `/admin`. Only when `user.role === 'admin'` |

- Import data, Help and About have no page yet, so they have **no row yet**. F-A7 adds `folder` Import data as the last row of card 1; F-A5 adds `help` Help and `heart` About and credits to card 3. Write that as one comment above the cards. A row that leads nowhere never ships.
- "Privacy and safety" is squad E's page (F-E4). Leave the row out when `app/(tabs)/settings/privacy/page.tsx` isn't in your copy, and say so in your report. The design has no such row; without it the page can't be reached from Settings.
- Workout tracker opens squad B's sheet from `components/workout/builder/tracker.tsx` (F-B2) over this page. Not in your copy: leave the row out and say so.
- `Button kind="line"` "Log out": `useLogOut()`, nothing else. Its words are already there.
- In `components/kit/shell/`, turn on the rail's Settings row if F-A1 left it off.

### `settings/theme/page.tsx`

One card per theme: Ink, Chalk, then every owned one. A card shows **its own colours**, not the current theme's: inline style from `SKINS[].swatch`. Name in `t-d2`, `note` below it ("Dark. The default.", "Light, for sunny gyms."), `Rep face-smirk` 84, and a `rush` button: "Use this", or "Using this" on the worn one. The worn card has a 4 px `rush` border, the others `line`.

- "Use this": `setThemeId(id)`, at once, no toast: you can see it. On the worn one it does nothing.
- Below: `SwitchRow` "Match my phone". On: `auto`. Off: the one of Ink or Chalk that is on screen now. While on, both Ink and Chalk say "Use this" and the switch is the mark; tapping one turns the switch off.
- Owned: `useLoad('store/all', storeApi.all)`, items of kind `theme` with `owned`, id without `theme.`. While it loads or when it fails: Ink, Chalk and the one being worn. **No error here:** the two free themes are what the page is for. A stored theme the answer says you don't own stays on; the server decides that later.
- Last, `ListRow` `bag` "More themes", sub "In the shop" → `/profile/store`. Without F-E7 in your copy: `/profile?view=store`.
- `role="radiogroup"` around the cards; the button is the radio.

### `settings/units/page.tsx`

`OptionList` label "Units": "Kilos and centimetres", sub "110 kg, 178 cm", `metric`; "Pounds and inches", sub "242 lb, 5 ft 10", `imperial`. `setPref('units', …)`. Under it in `t-s text-mute`: "Your old workouts convert too."

### `settings/calendar/page.tsx`

- "Week starts on": `ChipRow` Monday, Sunday → `weekStart`.
- "“This week” means": `OptionList` → `analysisWindow`. `calendar`: "Since Monday" (or "Since Sunday"), sub "21 December to today"; when today is the first day: "Just today, so far". `rolling`: "The last 7 days", sub "22 December to today", which is today and the six days before. The design says 20 December, which is eight days.
- Dates are worked out on the phone with `day()` on local days.

### `settings/other/page.tsx`

`Group`s of `SwitchRow`:

- **Feel:** Vibration `haptics` (turning it on calls `feel('commit')`, so you feel it). Sounds `sfx` (turning it on plays one). Rest timer alert `restAlert`. Less motion, "No rays, no loops", `lessMotion`. When the phone itself asks for less motion: on, `disabled`, `why` "Your phone asks for less motion, so it’s on."
- **Body map:** two cards side by side, `role="radio"`, each with `BodyMap view="front"` 150 px high and its name, "Man" and "Woman"; `rush` border on the current one. Which is current: `bodyFigure(prefs, user)`. Tap → `bodyMap` `man` or `woman`. Under it: "Changes the drawing only. Your ranks stay the same." `BodyMap` is F-D1's; props in `contracts/strength.md`.
- **Layout:** Suggest workouts `suggestedWorkouts`. Bigger Discovery posts `biggerDiscoveryPosts`.
- **Sharing:** Post workouts by default, sub "To friends only", `postWorkouts`.

### When a change doesn't save

`usePrefs().set` puts the old value back and rejects with the words. `Switch` handles it. For `ChipRow`, `OptionList` and the two body cards: `.catch((e) => toast(e.message, { bad: true }))`, and nothing more, because the value on screen comes from `prefs`. Put that in one helper, `useSetPref()`, in `lib/prefs.ts`.

### The old panel

`profile/settings.tsx`: its `units`, `themes`, `calendar`, `analysis`, `other` and `about` screens go, and their rows on its first page. "Notifications", "Account" and "Install" stay until F-A3 and F-A4. At the top of the first page one row "All settings" → `/settings`. In `ranks/calculator.tsx`, `profile/health.tsx` and wherever `grep -rn "view=settings" frontend/src` finds a link meant for units: → `/settings/units`.

## Edge cases

**79** theme before the first paint: `lib/theme-context` already does it; check by reloading. **80** an unknown stored theme is Ink. **87–91** `Loaded` isn't needed: every value is on the phone. No signal: units and the other server ones flip back and say so, the theme works. **93** Back from a page: Settings, at the same place in the list. **99** Less motion works on the page you are on. **100** each switch reads "Vibration, on". **101** units change on every open screen.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

At 390 px, as `test@reprush.test`, then 320 px and 200% text:

1. Every row opens a page or the sheet; Back returns. No Admin row. As `admin@`: the row, and it opens `/admin`.
2. Units → pounds → Ranks: lb. Reload: still lb. `curl` `GET /auth/me` with the token: `units` is `imperial`. Back to kilos.
3. Theme: Chalk, reload: no dark flash. Match my phone, then DevTools → Rendering → `prefers-color-scheme`: it follows with the page open.
4. `localStorage['reprush.sample'] = 'fail'`, `/settings/theme`: Ink and Chalk, no error. Remove it.
5. Calendar: Sunday: the first option now says "Since Sunday" with the right date.
6. DevTools Offline, switch Sounds: flips back, toast. Switch Theme: works.
7. Body map: Woman, reload, Ranks → Body: that figure. Your ranks are the same.
8. Log out: "Off already?", Stay stays, Log out lands on `/welcome`.
9. Beside `preview/profile.png`, Ink and Chalk. No console errors. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Notifications and install (F-A3). Account (F-A4). Feedback, Help, About (F-A5). Import (F-A7). Privacy and blocked people (F-E4). Buying a theme (F-E7).

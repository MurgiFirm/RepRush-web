# P1-A1: the look

**First piece of squad A. A2, A3 and A4 wait for it.** It is mostly copying values and drawings into the app, so copy exactly.

**Goal.** Put the new colours, fonts, themes, logo and Rep into the app beside the old look, with every old screen unchanged. Create the kit folder so three coders can fill it at once without touching the same file.

## Read first

- `docs/v3/DESIGN.md` and `docs/v3/contracts/kit.md`: the shared types, "Tokens", and the props of `Icon Glyph Logo Wordmark Rep RepLifting Bubble Say Flame Spark Money`. These names are law.
- `docs/v3/contracts/settings.md`, "Theme".
- `docs/brand-anime/round-3/build/kit.js` 1–60: `css` (lines 6–28), the icon paths `P`, `ic`, `gl`, `FL`, `flame`, `spark`, `bubble`, `tail`, `say`, `av`, `btn`, `pct`. `marks.js`, whole. `art-data.js` holds `glyph`.
- `frontend/src/app/layout.tsx`, `frontend/tailwind.config.ts`, `frontend/src/lib/theme-context.tsx`, `frontend/src/lib/themes.ts` 240–296.
- `frontend/src/app/kitchen-sink/page.tsx`: moves away, does not change.

## Build

### 1. Folder

```
frontend/src/components/kit/
  index.ts            export * from './types'; './base'; './controls'; './shell'; './game'   never edited again
  types.ts            Tone, IconName, Pose, Lifter, Person, Press
  kit.css  boot.tsx  fonts/
  base/      index.ts icon.tsx icon-paths.ts glyph-paths.ts logo.tsx rep.tsx small-art.tsx motion.ts feel.ts    yours for good
  controls/  index.ts button.tsx                                    A2 takes over
  shell/     index.ts nav.ts toast.ts overlays.tsx                  A3 takes over
  game/      index.ts tiers.ts progress.tsx avatar.tsx                    A4 takes over
  demo/      base.tsx controls.tsx shell.tsx game.tsx part.tsx
```

First versions for the others, with the full props type from the contract, so imports never change:

- `controls/button.tsx`: `Button` and `IconButton`, right look, working `onPress`, `href`, `disabled`, `submit`. Not yet: `why`, `busy`, double-tap lock.
- `shell/nav.ts`: `useGo()` that calls `router.push` or `replace`. `shell/toast.ts`: `toast()` that only stores the message. `shell/overlays.tsx`: `<Overlays/>` that returns null.
- `game/tiers.ts`: `TIER_HEX: Record<Tier, string>` from `kit.js` line 5, `unranked` #8D8698, and `toneColor(tone: Tone): string`. A3 and A4 both use it. `game/progress.tsx`: `Progress`, complete. `game/avatar.tsx`: `Avatar`, complete.

`Avatar`: square with radius 32% of its size, the photo if there is one, else the lifter at 92% height standing on the bottom edge. Colours: dev #FFD9B8, nia #FFD166, leo #BFE8E2, mara #FFB3C0, omar #C9C4F4, yuki #BFE0FF. Old `avatarId` values map idle→dev, cheer→nia, flex→omar, fire→leo, sleep→yuki, sad→mara; anything else is dev. A photo that fails to load shows the lifter.

### 2. `kit.css`

Plain CSS, no `@layer`, no `@apply`. Import it in `layout.tsx` **on the line before** `globals.css`, so Tailwind's classes win over it.

- `:root` holds the Ink values from `DESIGN.md` as `--k-page: 23 21 28;` and so on: channels, no commas. Names: `page surface raise line fg mute rush rush-text rush-edge ink chalk chalk-edge done done-bg done-text bubble bubble-text fire fire-bg`. `chalk-edge` is #B9AF9C, `rush-edge` #A81F3B. `:root.light` holds the Chalk values.
- The five store skins, each as `:root[data-skin="…"]`. They keep Ink's values for anything not listed; `bubble` is #F7F3EA.

| | page | surface | raise | line | mute | rush | rush-text | rush-edge | fire |
|---|---|---|---|---|---|---|---|---|---|
| `iron` | #1D2328 | #283037 | #353F47 | #4A5560 | #B4BEC6 | #F7F3EA | #F7F3EA | #B9AF9C | |
| `ember` | #21120C | #301A11 | #43261A | #6B3A22 | #CDB3A5 | #FF8A1F | #FF9E45 | #A8520A | #FFD166 |
| `pool` | #08262E | #0E343F | #154553 | #215E70 | #A9C6CE | #96E3FA | #96E3FA | #4796AD | |
| `matcha` | #19230F | #243117 | #324220 | #4A6132 | #BCC9AC | #C9E265 | #C9E265 | #7E9430 | |
| `night-gym` | #0D0C11 | #18151F | #262130 | #393247 | #B0A8BA | #FF9F43 | #FFAE61 | #A85F17 | #FF6B3D |

- `.t-d0` to `.t-d4`, `.t-body`, `.t-s`, `.t-xs` in rem (`t-d0` is 4rem, `t-d4` 0.9375rem). The `d` ones set `font-family: var(--font-dela), system-ui, sans-serif`, weight 400 and line height 1.12 (`t-d0`: 1). The others set line height 1.4 and no weight. Named `t-` because `tailwind-merge` would read `text-d1` as a colour.
- `.kit`: Zen Kaku with `system-ui` behind it, weight 500, 1rem, colour `fg`, background `page`. `Screen`, sheets and toasts put it on their outer element, so old screens are not touched.
- `.kit :focus-visible`: 3 px outline in `fg`, 2 px away, no ring.
- `.k-press` for things that sink: `transform: translateY(3px)` on `:active`, 80 ms. `.k-rush` and `.k-chalk`: `inset 0 -5px 0` shadow in the edge colour, 2 px when pressed.
- `.k-loop`: any endless animation. Under `html.calm`, and under `prefers-reduced-motion`, `.k-loop` has no animation.

### 3. Tailwind and fonts

- `tailwind.config.ts`: **add** the colours as `rgb(var(--k-page) / <alpha-value>)`, and radii `small icon btn card hero sheet` = 12 14 16 18 22 28 px. Change nothing that is there.
- Fonts: the one download allowed. `curl -A "Mozilla/4.0" "https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700;900"` lists four TTF addresses; fetch each once into `tools/robot/out/fonts/`. Then for each: `python -m fontTools.subset <in.ttf> --flavor=woff2 --layout-features='*' --unicodes="U+20-7E,U+A0-17F,U+2010-2015,U+2018-201E,U+2020-2022,U+2026,U+2030,U+2032,U+2033,U+2039,U+203A,U+20AC,U+2122,U+2190-2193,U+2212,U+2248,U+2260,U+2264,U+2265" --output-file=…`. Keep the four woff2 files and `OFL.txt` with both copyright lines (read them from name record 0 of the TTFs) in `kit/fonts/`. Under 120 KB together.
- `kit/fonts/index.ts`: `next/font/local`, variables `--font-dela` and `--font-zen`, `display: 'swap'`. Add both to the `<html>` class. Inter and Sora stay.
- Print the widths of 0 to 9 in each font with fontTools and put the answer in your report: if they differ and there is no `tnum`, clocks will wobble and B must know.

### 4. Themes

- `lib/skins.ts`: `SKINS` in the order ink, chalk, iron, ember, pool, matcha, night-gym, with the notes "Dark. The default.", "Light, for sunny gyms.", "Bare metal.", "Glows when you do.", "Cool down.", "Green, not from envy.", "One light on."; `skinOf(stored): { id: string; skin: string; light: boolean }`, where anything unknown is `ink` and `auto` asks `matchMedia('(prefers-color-scheme: light)')`; `applySkin(id)`; and `__selfcheck()` with `skinOf` for `null`, `'dark'`, `'light'`, `'winter'`, `'pool'`.
- `applySkin` sets `data-skin` and the class `light` on `<html>`, and `<meta name="theme-color">` to the page colour. Then it calls the old `applyTheme('light')` for a light skin and `applyTheme('dark')` for the rest, so old screens match. `dark` stays on `<html>`.
- `theme-context.tsx`: `useTheme()` returns `{ themeId, setThemeId }`, `themeId` being the stored choice. While it is `auto`, listen to the media query. The boot script sets `data-skin`, `light`, `data-mode`, `data-theme` and `color-scheme` by the same rule, and stays free of imports.
- `profile/settings.tsx` 139–165: list Ink, Chalk and "Match my phone" in place of `THEMES`. The old Store still lists old themes; using one gives Ink. That is known and ends with P3-E1.
- `layout.tsx`: `themeColor: '#17151C'`.

### 5. Pictures

- Python with Pillow: every PNG in `docs/brand-anime/round-3/sprites/` except `lift-strip`, saved as **lossless** WebP into `frontend/public/rep/<name>.webp`. They come out at 11 to 22 KB each, 36 files of them at most, under 600 KB together. Don't copy `sheets/`, `body/` or `lift.webp`. `base/rep.tsx` holds a table of their sizes, so the box is reserved before loading.
- `Rep`: `<img>` with `alt=""`, `aria-hidden`, width worked out from the height, `loading="lazy"` unless `eager`, `decoding="async"`, not draggable. In development it warns under 48, and for a full pose under 100.
- `RepLifting`: the six `lift-` images stacked, shown in the order 1 2 3 4 5 6 5 3 1 for 260, 260, 110, 380, 110, 760, 90, 90, 240 ms, by one CSS animation per frame with class `k-loop`. With less motion only `lift-6` shows. No timers.
- App icons: copy `logo/app-icon-192.png`, `app-icon-512.png` and `app-icon-maskable-512.png` over `public/icons/icon-192.png`, `icon-512.png` and a new `icon-maskable-512.png`; make `icon-180.png` with Pillow for `apple-touch-icon`. `public/icon.png` becomes the 192 one (pushes use it). Replace `src/app/icon.png` with `src/app/icon.svg`, a copy of `logo/favicon.svg`.
- `manifest.json`: the maskable entry apart from the plain ones (`purpose` `any` and `maskable`), `background_color` and `theme_color` #17151C. Drop `orientation`: a turned phone must work.
- `icon-paths.ts`, `glyph-paths.ts` and the logo outlines: write them with a throwaway node script from `kit.js`, `art-data.js` and `logo-letters.json`. **Generated values, never typed by hand.** `Icon` uses stroke 2.4, `more` and `check` 4 and 3.5. `Logo` uses the simple drawing under 24 px.

### 6. Motion, haptics, boot, page

- `motion.ts` returns props for a `motion.*` element: `enter(i = 0)` from `y: 10, opacity: 0`, 220 ms, delay 40 ms × `min(i, 5)`; `pop()` from scale 0.6, spring 300/24; `land()` drops from `y: -40`, squashes to `scaleY 0.92` and back, 450 ms; `rise()` from `y: '100%'`, 280 ms, ease `[0.32, 0.72, 0, 1]`; `fade()` 180 ms.
- `feel(kind)` calls `haptic()` from `lib/feedback.ts` with 10, 25, `[40, 60, 80]` and `[20, 40, 20]`. That function already follows the Vibration switch.
- `boot.tsx`, `<KitBoot>`: wraps the children in framer's `MotionConfig` with `reducedMotion` `"always"` or `"never"`, keeps the class `calm` on `<html>` in step, adds an empty `touchstart` listener so iPhones show `:active`, and renders `<Overlays/>` after the children. Less motion is on when the phone asks or when `(getPrefs() as { lessMotion?: boolean }).lessMotion` is true; read again on the window events `reprush:prefs` and `storage`. Mount it in `layout.tsx` directly inside `ClerkGate`.
- `git mv` the old page to `app/kitchen-sink/old/page.tsx`. The new `app/kitchen-sink/page.tsx`, never edited again: a heading, buttons for every skin and "Less motion", then `<DemoBase/> <DemoControls/> <DemoShell/> <DemoGame/>`. `part.tsx` exports `Part { title, children }`, the dashed box in the picture. `?only=game` shows one section. Fill `demo/base.tsx`: colours, type, icons, logo sizes, every pose, bubbles, lift loop. The other three are empty components.
- `ATTRIBUTIONS.md`: a line for each font (OFL) and for game-icons in the kit (CC BY 3.0).

## Edge cases

- **80** any old theme name falls to Ink; the boot script decides before the first paint, so no flash.
- **98** both modes from one list of names. **99** `calm`. **35** names in Bangla or Arabic fall through to `system-ui`. **103** pictures load when near; fonts swap in.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up a
```

1. `/kitchen-sink?only=base` at 390 px in Ink and in Chalk, beside `docs/brand-anime/round-3/preview/logo.png` and `components.png`: same colours, letters and drawings.
2. In the console: `localStorage['reprush.theme'] = 'winter'`, reload: Ink, no flash (`document.documentElement.className` has no `light`). `'chalk'`: light from the first frame, checked with the network slowed to 3G.
3. `/home`, `/workout`, `/ranks`, `/friends`, `/profile` as `test@reprush.test`: screenshots before and after your change are the same, apart from the browser bar colour.
4. `/kitchen-sink/old` still shows every self-check passing.
5. `ls -l frontend/public/rep | awk '{s+=$5; if ($5>61440) print "TOO BIG", $9} END {print s/1024 " KB"}'`: under 600 KB, no "TOO BIG".
6. Turn on "reduce motion" in Chrome's rendering panel: the lift loop stands still.
7. `node tools/stack.mjs down a && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Every other control, sheets, the tab bar, rank plates, the body map. No old screen changes except the theme list. Old tokens, fonts and `themes.ts` go in Phase 4.

# P1-A3: screens, sheets, back and loading

**After P1-A1. Built at the same time as A2 and A4, in another copy.** Frontend only. No server change.

**Goal.** Build the frame every screen sits in, everything that opens over it, and one way of going back that is right every time. Then no screen has to think about notches, keyboards, lost signal or unsaved typing.

## Your files, and nobody else's

| Yours | Not yours |
|---|---|
| everything in `frontend/src/components/kit/shell/` | any other folder in `kit/`, `kit.css`, `types.ts`, `boot.tsx`, `kit/index.ts` |
| `frontend/src/components/kit/demo/shell.tsx` | the other demo files, `app/kitchen-sink/` |
| `frontend/src/lib/use-unread.ts` (new) | `app/(tabs)/layout.tsx`: the old shell stays until F-A1. `lib/sample/index.ts` is on v3 already: import it |
| `tools/checks/kit-shell.mjs` | |

`kit/index.ts` already exports your folder, `KitBoot` already renders `<Overlays/>`, and `/kitchen-sink` already shows `DemoShell`. A1 left first versions of `nav.ts`, `toast.ts` and `overlays.tsx`: finish them, keep the names. Import `Button` and `IconButton` from `../controls`, `Avatar` and `Progress` from `../game`, the rest from `../base`; the first versions there are enough, and the finished ones have the same props. For styling Tailwind can't do: `shell/shell.css`, imported in `shell/index.ts`, classes starting with `ks-`.

**What you need from A6, without waiting for it:** one small file, `shell/saved.ts`.

```ts
readSaved<T>(key: string): T | undefined        // localStorage `reprush_load_v1/<key>:<id>`, id from the cached `reprush_user_v1`
writeSaved(key: string, value: unknown): void    // nothing when there is no id; a full phone is ignored, it is only a cache
loginGone(): boolean                             // a cached user but no getToken()
```

A6 replaces the bodies with `lib/account.ts`. Touch storage nowhere else.

## Read first

- `docs/v3/contracts/kit.md`: "Frame", "Over the page", "Loading, empty, error, offline", "Hooks" (`useFormat` and the formatters are A4's), "An endpoint that does not exist yet", "Layouts". Names and props there are law.
- `docs/v3/DESIGN.md`; `docs/v3/EDGE-CASES.md` 88 to 100.
- Looks, in `docs/brand-anime/round-3/build/`: `kit.js` 63 `top`, 64 `bar`, 65–67 tab bar, 73 `rays`. `screens-a.js` 6–8 `scr`, `foot`, `prog`. `screens-c.js` 15–19 `sheet`, `head`, `ask`, `empty`, `win`.
- `frontend/src/components/ui/sheet.tsx`: how the old sheet uses Radix Dialog. `frontend/src/app/(tabs)/layout.tsx`: where the top bar's numbers come from. `frontend/src/lib/use-offline.ts`. `frontend/src/lib/shell-stats.ts`.

## Build

### Screen and bars

- `Screen`: `min-height: 100dvh`, column of 480 px at most in the middle, class `kit`, `px-5`. `top` sticks, with `env(safe-area-inset-top)` above it. `foot` sits **in the flow** and sticks to the bottom (`position: sticky`), with the home bar's inset under it, so it can never cover the last row. Content gets bottom padding of `var(--k-dock, 0px)`.
- With the keyboard open (`visualViewport.height` more than 150 px under the window's), `foot` sits on top of the keyboard and the tab bar hides. The focused field scrolls into view above `foot`.
- `<h1>` hidden with the title, unless `top` holds a `BackBar`, which makes the visible title the `<h1>`. `BackBar` says so through a small context. Sets `document.title` to "<title> · RepRush".
- `Screen` draws `<OfflineLine/>` under `top`: "Offline. Everything you log is saved on this phone." With something waiting: "Offline. 3 changes will send later." Online and still sending: "Sending 3 changes…". `needsLogin`: "Log in again to send 3 changes." as a link to `/login?again=1&next=<here>`. Nothing at all in the normal case.
- `StepBar`: back arrow and `Progress`. `BackBar`: arrow, title in `t-d3`, one line with "…", `end` or an empty 44 px so the title stays centred. **Without `parent` there is no arrow**, only the empty 44 px: the Profile tab uses it like that.
- `TopBar`: `top` in the design. Avatar with level and bar → `/profile`; flame → `/profile/calendar`; Spark → `/profile/store`; the bell → `/notifications` when no `action` is given. One module-level store fetches `gameApi.me()` once, shares it with every `TopBar`, and fetches again on `STATS_CHANGED` and when the page comes back to the front after 60 s. While loading: bones the same size. Never a "0" that is not known.
- The bell's number is `useUnread(): number` from `lib/use-unread.ts`. You make that file with a body that returns 0 and the comment `// SAMPLE: GET /notifications/unread`; squad E fills it in F-E10. 0 shows no badge, above 9 is "9+", the name says "Notifications, 3 new".
- `AppFrame`: the tab bar on exactly `/workout /home /ranks /friends /profile`, side tabs from 900 px on every page ("Wide screens" below). `dock` sits above the tab bar. A `ResizeObserver` writes the height of both to `--k-dock` on `<html>`. Current tab tapped: scroll to top; at the top already: go to the tab's first page. Each tab remembers its last address and scroll place for as long as the app is open. Only the kit page uses `AppFrame` in this piece.
- `Screen` renders its content as `<main id="main">`, one per page.

### Wide screens (not in the design; this is the ruling)

- Under 600 px: a phone. From 600 to 899: the same, column 480 in the middle, and the tab bar's five buttons sit within those 480 px while its background runs full width.
- From 900 px: a rail on the left, `position: fixed`, 232 px, `bg-surface` with a `line` border on its right, `p-4`. From the top: `Wordmark` 28 px high; the five tabs as rows of 48 px, `rounded-btn`, icon 24 and `t-body font-bold`, the current one `bg-raise` with the icon in `rush`; at the very bottom a row "Settings" with `gear` → `/settings`. No tab bar at the bottom. `--k-rail` on `<html>` is 232 px, else 0, and the page area gets it as left padding, so column, `foot` and dock stay centred in what is left.
- Sheets become panels in the middle. The column never gets wider and never splits: one design, one set of habits.
- A turned phone (under 480 px high, under 900 wide): the tab bar shows icons only, 44 px, and Rep in empty states is 110 px.
- Mouse: rows and buttons get a `raise` hover, only inside `@media (hover: hover)`. Focus is always visible with the keyboard.

### Going back: `nav.ts`

A list of the in-app places visited, kept in `sessionStorage`, one number per entry in `history.state` (keep what Next stores there: spread it).

- `useGo()`: `router.push` or `replace`. From inside an open sheet it first closes the sheet and **replaces** the entry the sheet added, so Back never lands on a page with a ghost sheet.
- `useBack(parent)`: when the entry before this one is `parent`, `router.back()`; otherwise `router.replace(parent)`. So the arrow always means the parent.
- The phone's own Back: closes the top sheet or question first. Otherwise the browser goes to the previous place. On a link opened cold there is none, so on the first tap or key the page adds one entry for itself, and Back then replaces it with `parent`. It has to wait for a tap: Chrome skips entries made without one.
- `useUnsavedGuard(dirty)`: a stack in the module. While the top one is dirty, `useGo`, `useBack`, a tab tap, a sheet's close and the phone's Back first ask: "Leave without saving?", "What you changed here goes away.", `yes` "Leave", `no` "Keep editing". For Back, put the entry back first, then ask. Closing the tab uses `beforeunload`. Not dirty: never asks (case 94).
- All decisions are pure functions in `nav-rules.ts` with `__selfcheck()`: `backTarget(places, here, parent)`, `isTab(path)`, `tabTap(path, scrollY, memory)`.

### Over the page

- `Sheet` on Radix Dialog, in a portal with class `kit`. Grab bar, title in `t-d2`, close button, own scroll, `foot` fixed at its bottom above keyboard and home bar, 92dvh at most, `bg-surface`, radius 28 on top. From 900 px it is a panel in the middle, 480 wide.
- Drag: from the grab bar and title always, from the content only when it is scrolled to the top. Follows the finger, no upward stretch, closes past 30% or a fast flick, otherwise springs back. Opening adds a history entry; closing any other way than Back removes it.
- With `dirty`, every way of closing asks first, and the sheet stays where it is meanwhile. Focus returns to what opened it, or to the page's `<h1>` when that is gone. Two sheets may stack; Back and Esc close the top one only.
- `Dialog`: same base, no drag, Rep on top at 150 px, title and body centred, buttons under each other. `ask()` puts one in a queue in the module; `<Overlays/>` draws the first. `yes` on top for a normal question. With `danger`, `no` is the red button and `yes` the `line` one, with 12 px between them. It resolves exactly once.
- `toast()`: one at a time, a new one replaces the old. Sits above `--k-dock` and above an open sheet's `foot`. `role="status"`, `bad` uses `role="alert"`. 4 s, 5 s with Undo; waits while touched, hovered or focused, and while the page is hidden. Swipe down or Esc puts it away. `undo` runs once.
- `Rays` and `Moment`: `rays` and `win` from the design, colours from `toneColor` in `../game/tiers`. 14 wedges, one turn in 24 s with `k-loop`, two shades worked out from the tone. `orange` is #FF8A1F with #FFA04A; `night` #17151C with #2A2632; `grey` #6B6675 with #7A7584. Text on rays is `ink`, on `night` it is `chalk`. `onSkip` shows "Skip" at the top right. A tap on the page does nothing: only buttons move on.

### Loading: `load.tsx`

`useLoad(key, get)`: gives the saved answer at once with `stale: true`, fetches, saves, swaps. Fetches again on coming back online and when the page returns to the front after 60 s. Two components with one key share one request. An answer that comes after leaving, or after a newer request, is dropped. First render has no data on server and phone alike, so React does not complain; saved data arrives in the layout effect.

`Loaded`: bones only after 150 ms without data, with `aria-busy`. Error and no data: `ErrorState`, "Couldn't load <what>.", "Try again"; offline: "<What> needs a connection the first time." Error with data: keeps the data and shows one line above it, "Couldn't refresh. This is from <time>.", with Try again. `isEmpty` or an empty array: `empty`.

`EmptyState`: Rep at 220 px, 150 when the window is under 640 high. `Bone`: `raise`, a soft fade between 60% and 100%, still with less motion. `MoreRows`: an `IntersectionObserver` 400 px ahead, one request at a time, "Try again" on failure, a real "Show more" button for keyboards.

`useOnline()`: `online`, `pending` from `pendingCount()` and `subscribe`, `needsLogin` from `loginGone()`. `useReducedMotion()`: is `calm` on `<html>`, kept live with a `MutationObserver`.

For the demo, `sample()` from `@/lib/sample`: with `localStorage['reprush.sample'] = 'fail'` it rejects, with `'empty'` lists come back empty.

### Demo

`demo/shell.tsx`: tab bar in all five states first, as in `components.png`; `TopBar` with `stats` given; buttons that open a sheet, a long sheet, a dirty sheet, a sheet on a sheet, both kinds of question, toasts, a Moment for gold, orange and night; `Loaded` in all six states with `sample()`; `MoreRows` with 45 rows. `/kitchen-sink?only=shell&frame=1` wraps the demo in `AppFrame` with a dock and shows a `Screen` with `BackBar`, a dirty form and a `foot`.

## Edge cases

**88 to 91** `Loaded`. **92** ask and toast settle once. **93** nav and sheets. **94** guard. **95** 480 px column, side tabs, a turned phone. **96** sheets and bars grow with text. **97** `foot`, keyboard, notch. **99** sheets fade instead of sliding, rays stand still. **100** focus trapped and returned, everything named. **42** `needsLogin` line. **104** `saved.ts` never throws.

## Prove it

```bash
node tools/checks/kit-shell.mjs      # shell ok: runs nav-rules.ts's self-check
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

On `/kitchen-sink?only=shell` at 390 px, Ink and Chalk:

1. Tab bar matches `docs/brand-anime/round-3/preview/components.png`.
2. Open a sheet, press the browser's Back: the sheet closes, the address is the same. Forward does not open a ghost.
3. Sheet on a sheet: Esc closes one, Esc again the other, focus is on the first button.
4. Dirty sheet: drag, Esc, outside tap, close button and Back each ask. "Keep editing" keeps the text. Clean: none asks.
5. Open `?only=shell&frame=1` in a new tab, tap once, press Back: it goes to the parent, not to a blank page.
6. Chrome's network panel on Offline: the line shows in 1 s. Back online: gone.
7. `reprush.sample` set to `fail`, then `empty`: the error and empty states; "Try again" works after removing it.
8. A phone of 390 by 500 (keyboard size): `foot` is visible and the last row can be scrolled above it.
9. 200% text, 320 px, 844 by 390 and 1280 px: no sideways scroll, nothing covered.
10. Tab through with a screen reader's tree open: one `<h1>`, sheets are dialogs with names. No console errors.
11. `/home` and `/workout` look as before. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Swapping the old shell for `AppFrame`, the inbox, `error.tsx`, `/offline` (F-A1) and the settings screens. Per-account storage (A6). Any server change.

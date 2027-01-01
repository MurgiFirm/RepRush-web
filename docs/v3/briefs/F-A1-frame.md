# F-A1: the new frame around every page

**Needs:** kit A1 to A4, F-A0. **Nothing can run beside it that touches `app/(tabs)/layout.tsx`. Squads B, D and E wait for this:** merge it first. Frontend only.

**Goal.** Every page sits in the new frame, with one top bar and one tab bar, also the pages nobody has redrawn yet. And when something is missing, broken or offline, the app says so in its own voice and shows a way out.

**Screens:** `offline` `oops` `notfound` `loading`, and the tablet and desktop layout.

## Read first

- `docs/v3/contracts/kit.md`: "Frame", "Loading, empty, error, offline". `docs/v3/contracts/accounts.md`: "What the screens see".
- `frontend/src/app/(tabs)/layout.tsx`: all of it goes, except the check for a logged-in person.
- `frontend/src/app/error.tsx`, `offline/page.tsx`: keep what their headers explain, not their look.
- `frontend/src/components/workout/active-session-bar.tsx` 45–90.
- The look, in `docs/brand-anime/round-3/build/`: `screens-b.js` 85–91 (`edge`, `offline`, `oops`), `screens-c.js` 191 `loading`, 192 `notfound`; `preview/edge-cases.png`.

## Build

### `app/(tabs)/layout.tsx`

```tsx
<AppFrame dock={<ActiveSessionBar />}>{children}</AppFrame>
```

- Nobody logged in, not loading: `router.replace('/welcome')`, as today. Still loading: `<AppFrame><PageBones /></AppFrame>`, so nothing jumps when the page comes.
- The stats fetch, `StreakSheet`, `TopBar`, `TabBar` and the hidden `<h1>` leave this file: the kit does them.
- **`dock` belongs to squad B.** Write above the line: `{/* F-B4 puts <WorkoutDock /> here. AppFrame measures it. */}`. Until then the old bar sits there: in `active-session-bar.tsx` replace `fixed inset-x-0 bottom-[…] z-40` with `relative`, nothing else.

### `components/layout/old-frame.tsx` (new)

`<OldFrame title>{children}</OldFrame>`: the kit's `TopBar`, then `<main id="main" className="mx-auto max-w-2xl px-4 py-4">` with a hidden `<h1>` and `OfflineBanner`, and `padding-bottom: calc(var(--k-dock, 0px) + 16px)`. Header comment: a page that has been rewritten uses `Screen` and must not use this; delete the file when `grep` finds no user.

In `home`, `workout`, `ranks`, `friends` and `profile` `/page.tsx`, two edits and no more:

```tsx
function OldHome() { …what was the default export… }
export default function HomePage() { return <OldFrame title="Home"><OldHome /></OldFrame>; }
```

The other squads replace these files whole. **So the page itself decides, and there is no list of finished pages for five squads to edit.**

`workout/page.tsx` 478: `bottom-[72px]` becomes `bottom-[var(--k-dock)]`, so "Start" stays above the bar and the dock. `profile/routine-editor.tsx` 406: `bottom-0` becomes `bottom-[var(--k-dock)]`.

### `components/layout/page-bones.tsx`, `app/(tabs)/loading.tsx`

`PageBones` is `loading`: two small bones in a row (130 and 110 by 40), then 230 high at `rounded-hero`, 76, 250, 60. Nothing for the first 150 ms. `aria-busy`, hidden text "Loading". `loading.tsx` returns it. That file also gives every page here the `Suspense` that `useSearchParams` needs.

### `components/layout/message-page.tsx`

The design's `edge`, for the pages below: `<Screen center>` with `EmptyState`. Props `{ pose; title; body; children }`.

### `app/not-found.tsx`

`face-shock`, "Wrong gym.", "This page doesn’t exist, or the link has expired." **Take me home** → `/home`. Works logged out: Home then leads to Welcome. Sits outside `(tabs)`: no tab bar.

### `app/error.tsx`, and `app/(tabs)/error.tsx` with `export { default } from '../error'`

- `face-shock`, "That wasn’t me.", "Something broke on our side. Your sets are safe." With something waiting: "Something broke on our side. Your sets are safe: 3 changes are saved on this phone and will send." Below in `t-xs text-mute`: "Reference <digest>", when there is one.
- **Try again:** `reset()`. The page is drawn anew, so a counter in React is lost: keep `{ path, at }` in a module variable.
- Broke again on the same path within a minute: the button is **Take me home**. It first drops saved answers, `namesMine('reprush_load_v1/')` and the three `reprush_home_v1 reprush_ranks_v1 reprush_profile_v1` with `dropMine`, because one bad saved answer would break the page forever. Then `window.location.href = '/home'`. **Never drop anything else:** the other names hold workouts.
- On `/home` itself the second time: after the same cleaning, `window.location.reload()`, button "Start over".
- `error.name === 'ChunkLoadError'` (a new version came out while the app was open): Try again is `window.location.reload()` at once.
- Keep `console.error` with the digest.

### `app/global-error.tsx`

Only when the root layout itself breaks, so there are no providers, no kit parts and maybe no fonts. Its own `<html lang="en" data-skin="ink"><body>`, plain elements, inline styles: `#17151C`, `#F7F3EA`, button `#FF3B5C` with `#17151C` text in weight 900, 56 px high, radius 16, `<img src="/rep/face-shock.webp" alt="">`. Same words, "Try again" → `window.location.reload()`, and a link "Take me home" → `/home`. Imports nothing but React.

### `app/offline/page.tsx`

The service worker shows it in place of any page it has not saved, **at that page's address**.

- `drink`, "No signal. No problem.", "Keep lifting. Your sets are saved on this phone and sync when you’re back online."
- Workout running: **Back to my workout** → `/workout/session/<id>`, and **Try again** `line`. Else **Go to Home** → `/home`, and **Try again** `line` → `window.location.reload()`.
- The signal comes back: `void flushOutbox()`, then reload when the address is not `/offline`, else `/home`. Once, not in a loop: only on the `online` event.
- Opened with signal: "This page isn’t saved on your phone yet.", "It needs a connection the first time.", Try again first.

### Wide screens

A3 built the rail and the 480 px column. Here you check them with real pages: old pages may be up to 672 px wide in the space right of the rail; nothing goes under it.

## Leads nowhere until later, and that is known

`TopBar` links to `/notifications` (F-E10), `/profile/calendar` (F-E6) and `/profile/store` (F-E5). Until those land they show "Wrong gym.". The rail's Settings waits for F-A2. Don't build stand-ins: a redirect to `/profile?view=store` would loop once F-E5 is in. The old streak sheet is gone.

## Edge cases

**88** bones in the layout of the page. **89, 90** `error.tsx`. **91** offline page. **93** Back from not-found works. **95** 320 px to 1280 px and a turned phone. **97** `foot` and dock above the home bar. **100** one `<h1>`, one `<main>` per page.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

At 390 px, as `test@reprush.test`:

1. Home, Workout, Ranks, Friends, Profile: one top bar, one tab bar, the content works as before. In the console, `document.querySelectorAll('h1, main').length` is 2 on each.
2. Profile: every `?view=` panel opens and its back arrow works.
3. Start a workout, go to Home: the bar sits above the tabs; the last card can be scrolled clear of it. On Workout, "Start" is above both.
4. `/nonsense`: "Wrong gym." with and without a login.
5. Put `throw new Error('x')` in `ranks/page.tsx`: the message, tab bar still there. Try again: it now says Take me home; it goes, and a set you logged offline before is still waiting. Take the line out.
6. Break a saved answer: `localStorage` `reprush_home_v1:<id>` to `{"streak":5}`, block `/api/*`, reload: worst case the message twice, then a working Home.
7. 320, 600, 900 and 1280 px, and 844 by 390: no sideways scroll; rail from 900.
8. Ink and Chalk, beside `preview/edge-cases.png`.
9. No console errors. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS. It leaves a production build: start it with `npx next start -p <your port>` in `frontend/`, open Home once, DevTools Offline, open `/ranks?tab=calc&x=1`: the offline page or a saved page, never the browser's dinosaur. Throw in `app/layout.tsx`, build again: `global-error`. Take it out.

## Not in this piece

Any page's new look. Settings (F-A2). The new-version sheet and syncing (F-A6). Admin and the oldest pages (`/dashboard`, `/progress`, `/leaderboard`, `/achievements`), which keep `AppShell`. `next.config.js`.

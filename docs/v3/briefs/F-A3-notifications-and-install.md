# F-A3: notifications, and the home screen

**Needs:** F-A2, P1-A6 commit 2. **Beside:** F-A4, F-A5, F-A6, F-A7. The two sheets that come up by themselves show on Home, so they need nobody's Home to be finished. Frontend only.

**Goal.** Rep asks once, at a good moment, and takes no for an answer. The settings page always tells the truth about whether this phone will buzz, and says what to do when it won't.

**Screens:** `notif` `/settings/notifications`, sheets `pushask`, `pushoff`, `install`.

## Read first

- `frontend/src/lib/push.ts`, all of it: `enablePush()` gives `{ ok, reason }`. `components/profile/notification-settings.tsx`: what it does today; it goes.
- `docs/v3/contracts/settings.md`: "Until the server is unparked", "Pushes".
- `profile/settings.tsx` 78–90: `beforeinstallprompt`. `lib/active-session.ts`. `workoutsApi.getSessionHistory`.
- `docs/v3/EDGE-CASES.md` 82, 83. The look: `screens-b.js` 83, `screens-c.js` 185–187, `preview/edge-cases.png`.

## Build

### `lib/phone.ts` (new), pure, with `__selfcheck()`

```ts
type PushState = 'on' | 'off' | 'blocked' | 'install-first' | 'unsupported';
pushStateOf(p: { ios: boolean; standalone: boolean; supported: boolean; permission: string; subscribed: boolean }): PushState
isIos(ua: string, touchPoints: number): boolean      // iPhone, iPad, iPod, or "Macintosh" with more than 1 touch point
usePush(): { state: PushState | null; turnOn(): Promise<PushResult>; turnOff(): Promise<void>; refresh(): void }
```

- Order: iOS and not standalone → `install-first`, whatever else is true. Not supported → `unsupported`. `denied` → `blocked`. Granted and subscribed → `on`. Else `off`.
- `usePush` works it out on mount and each time the page becomes visible: people come back from the phone's settings. `null` until known; show no switch state before that.
- `standalone`: `matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`.

### `lib/install.ts` (new)

`beforeinstallprompt` fires once, early, on whatever page is open. Catch it at module level: `preventDefault()`, keep the event, tell listeners. Import the module in `app/layout.tsx`'s client part (beside `OutboxSync`), or it comes too late.

```ts
useInstall(): { way: 'prompt' | 'ios' | null; install(): Promise<boolean> }     // null: installed already, or this browser can't
```

`appinstalled` clears it.

### `settings/notifications/page.tsx`, `BackBar title="Notifications" parent="/settings"`

`Say pose="face-sleepy"`: "I’ll only text when it matters. Mostly."

First, the phone itself, a `Card` with one `SwitchRow` `bell` "Notifications on this phone":

| `state` | Switch | Below the switch |
|---|---|---|
| `on` | on. Off → `turnOff()` | |
| `off` | off. On → `turnOn()`, inside the tap, or the browser refuses the question | |
| `blocked` | off; tapping opens `pushoff` | "Blocked in your phone settings." |
| `install-first` | off; tapping opens `install` | "iPhone only allows this from the home screen." |
| `unsupported` | off, `disabled`, `why` "This browser can’t show notifications." | the same words |

`turnOn()` refused: `denied` → `pushoff`. `not-configured` → toast "Notifications aren’t set up here yet." (that is local copies, not production). `error` → "That didn’t work. Try again."

Then three `Group`s. The design has no main switch; without one, six switches say "on" on a phone that never buzzes.

- **Reminders:** Workout time `notifyWorkout`. Streak about to end `notifyStreak`. Rank slipping `notifyRank`.
- **Friends:** Someone passed you `notifyPassed`. Reactions and comments `notifySocial`.
- **From us:** New features `notifyNews`.
- `ListRow` "Creatine and supplements", sub "Set per supplement" → `/profile/health/supplements` when squad D's page is there (F-D7), else `/profile?view=consumables`.

The six belong to the account, not the phone. While `state` isn't `on` they still work but sit at 50% under the line "Turn on notifications above and these start working." They never pretend to be off.

### `pushask`, `components/account/push-ask.tsx`

`Sheet` with `art` `Rep wave` 320. "Can I text you?", "Only for workout reminders and when your streak’s about to end. You choose which." **Yes, go on** → `turnOn()`, closes; refused by the phone: just closes, no second sheet. **No thanks** `line` → closes.

### `install`, `components/account/install-ask.tsx`

`Rep point` 310, "Put me on your home screen."

| `way` | Words | Buttons |
|---|---|---|
| `ios` | "Tap Share, then “Add to Home Screen”. It opens faster and works without signal." In a browser on iOS that isn't Safari: "Open this page in Safari, tap Share, then “Add to Home Screen”. …" (`CriOS`, `FxiOS`, `EdgiOS` in the address the browser sends) | "Done", "Not now" `line` |
| `prompt` | "It opens faster and works without signal." | "Add it" → `install()`; "Not now" `line` |

From Notifications on iOS a line more: "Then open me from there, and I can text you."

### `pushoff`, `components/account/push-off.tsx`

`Rep sleep` 290, "You’ve muted me." On a phone: "Notifications are off in your phone settings. Turn them on there if you change your mind." In a desktop browser: "Notifications are off for this site in your browser. …" **Okay**.

### When they come up by themselves: `components/account/asks.tsx`

`<Asks />` in `app/(tabs)/home/page.tsx`, last line, one import. It draws nothing or one sheet. The rule is a pure `nextAsk(s): 'push' | 'install' | null` with a selfcheck:

- Finished workouts, from `useLoad('workouts/count', …)` on the history, asked only when a flag below is still open.
- 1 or more, `state === 'off'`, never asked → `push`. 2 or more, `way` not null, never asked → `install`. Both: `push` first, `install` another day.
- On iOS in the browser `push` is skipped, not used up: it comes after installing.
- Never when: a workout is running; offline; anything is open over the page; within 24 h of the other ask; within 10 minutes of the newest workout in the history ending, so it never follows a win screen.
- Wait 2 s on Home before opening. Squad D's `Moments` (F-D8) comes first: when a kit sheet or `Moment` is open at that time, not this visit.
- Shown is asked: write `reprush_asked_push` or `reprush_asked_install` with the time as it opens. Per phone, not per account, because the permission is too. This is why they use `localStorage` and not `writeMine`; wrap in `try`.

### Settings

`settings/page.tsx`: Notifications → `/settings/notifications`, sub "On" or "Off on this phone". New row, own card above Log out, only when `way` isn't null: `plus` "Put RepRush on your home screen" → `install`. Remove "Notifications" and "Install" from `profile/settings.tsx`, delete `notification-settings.tsx`.

## Edge cases

**82** `pushoff`, and the page looks again when you come back. **83** `install-first`. **44** logging out removes this phone's subscription (P1-A6). **24** never over a workout. **93** Back closes the sheet and counts as "not now". **97** buttons above the home bar. **100** focus back where it was.

## Prove it

`tools/checks/asks.mjs`, made like `prefs.mjs`: runs both selfchecks. Cover: 0, 1, 2 workouts; one that ended 9 and 11 minutes ago; asked before; iPhone in the browser with 5 workouts gives `install`, never `push`; an iPad that calls itself a Mac.

`bash tools/check.sh quick && node tools/stack.mjs up <your copy>`, 390 px. The service worker is off in dev and there are no push keys locally, so `on` can't be reached here:

1. `/settings/notifications`: switch on → the browser asks → allow → "Notifications aren’t set up here yet.", switch off again.
2. Lock icon → block notifications → come back to the tab: "Blocked in your phone settings.", tap → `pushoff`.
3. The six switches: change two, reload: kept. Log in as `maya@`: hers are the defaults.
4. DevTools as iPhone: `install-first`, tap → `install` with Safari's words. The Settings row is there.
5. As `test@` with old workouts, permission reset, both flags removed: Home → after 2 s `pushask`. No thanks, reload: nothing. Set `reprush_asked_push` two days back: `install`, when the browser offers it.
6. Start a workout, remove the flags: nothing on Home.
7. Ink and Chalk beside `preview/edge-cases.png`; 320 px. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

**Cannot be tested here:** a real push and a real install. List both for the first run on a phone.

## Not in this piece

What the server sends (P1-A5, parked). The bell and the inbox (F-E10). Reminder times per supplement (F-D7).

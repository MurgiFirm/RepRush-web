# F-B4: rest, the bar on other tabs, and everything that can go wrong

Screens: `resting`, `docked`, and from PLAN section 6: workout recovered, open on another device, "Still going?".

**After:** F-B3. **Kit used:** A2 `Button Card ChipRow ListRow`; A3 `AppFrame`'s `dock`, `Dialog Sheet toast useGo useOnline`; A4 `Rep useFormat clock ago day`; A6 `usePrefs`.

**Goal.** A rest is right to the second, wherever you are in the app and whatever the phone did meanwhile. When something is wrong, the page says so in plain words, and nothing is lost.

Read "Rules for every squad B screen" in `F-B1-lift-sheets.md` first.

## Read first

- `F-B0-phone-plumbing.md`: `rest-store.ts`, `start.ts`. `docs/v3/contracts/workout.md`: `syncState`, `getRefused`, `retryRefused`, `dropRefused`.
- `frontend/src/components/workout/active-session-bar.tsx`, `rest-timer.tsx`: replaced and deleted here.
- The look: `screens-a.js` 80 `resting`; `screens-c.js` 57 `docked`.
- `docs/v3/EDGE-CASES.md` 5, 7, 14, 22 to 27, 42.

## Build

### `components/workout/session/rest-bar.tsx`, in `foot` while a rest runs and the keypad is closed

- `Rep` `drink` 84 px, "Breathe. Sip. Scroll nothing.", **+30 s** (`line`) and **Skip rest** (`chalk`, grows). Under 340 px wide Rep goes.
- +30 s: `addRest(30)`. At 60 minutes it is disabled, `why` "An hour is the most." Skip rest: `endRest()`, stay here.
- Effort on: a `ChipRow` "How many more could you have done?" 0, 1, 2, 3, 4+ for the set just ticked (RPE: "How hard was that?" 6 to 10). One tap saves it with `queuePutSet`; ignoring it is fine.
- At zero: header "Rest’s over" for 5 s in `rush`, `sfx` and buzz once if `restAlert` is on, and **always** the visible change (25). Then `endRest()` and the normal header. The next row is active.
- Opening the keypad during a rest is fine: the rest goes on in the header.
- Ticking another set during a rest starts a new one. Adding a set leaves it running.

### `components/workout/workout-dock.tsx`

`<WorkoutDock/>` for `AppFrame`'s `dock`. Shows on every page while a workout runs, except the live workout, finish, Win and share pages. `rounded-card`, 12 px from the edges, whole bar taps → `/workout/session/<id>`.

| State | Look | Words |
|---|---|---|
| resting | `rush`, timer | "Rest 1:26" / "Back squat, set 2 next" / "Back to it" |
| rest over | `rush`, a slow pulse, still with less motion | "Rest’s over" / "Back squat, set 2" / "Back to it" |
| no rest | `surface` with a `line` border | "Leg day, 24:45" / "5 sets done" / "Back to it" |

Tapping puts `focus` on that row before going, so the page opens on the exact set (24). It listens; it never asks the server. `AppFrame` measures its height, so nothing hides behind it (RR-002). **Mounting is squad A's line** in `app/(tabs)/layout.tsx`: put it in your report, and add it in your copy.

### Screen stays awake: `lib/workout/wake-lock.ts`

`useWakeLock(on)`: `navigator.wakeLock.request('screen')` while the live workout is visible; asks again on `visibilitychange`; lets go on leaving. Not supported or refused: silent.

### Questions when the page opens, `components/workout/session/open-guards.tsx`

One at a time, in this order:

1. **Gone or finished elsewhere.** Online, `getSession(id)` in the background, on opening and when the page comes back to the front after 30 s. 404: the "This workout is gone." page, unless its own writes still wait. `completedAt` set while it runs here: "You finished this on another phone." → **See how it went** → Win 1. Waiting sets still send.
2. **Still going?** `isStale` (over 3 h since the last set): `Dialog` `sleep` "Still going?", "Your last set was yesterday 19:40." **Finish it at 19:40** → finish page with `?end=<ms>`. **I’m still lifting** (`line`) → don’t ask again for 3 h, saved in the working copy. **Bin it** (`quiet`) → the Leave question’s bin path. No sets at all: "You started this yesterday and logged nothing." with **Bin it** first.
3. **Recovered.** The app was closed for over 2 minutes with something typed and not ticked: `toast` "Right where you left it." Nothing to tap.

### Another tab or phone (5)

- Two tabs: `subscribeWorking` already redraws. When the change came from another `tab` and touches the open card: line under the header "Updated on another device", gone after 4 s. Typed numbers on other rows stay.
- Another phone: after `getSession`, sets this phone doesn't know appear in their rows, or in new ones through `adopt`, with the same line. What this phone has waiting always wins over the server's older copy. A set removed elsewhere loses its tick here.
- Limit today: a plan changed on one phone does not reach the other until the backend piece P1-B2. Its sets do.

### `components/workout/session/sync-line.tsx`, under the header, first that applies

| When | Words | Tap |
|---|---|---|
| `full` | "Your phone is full. Your last sets aren’t saved on it yet. Keep this page open, or free some space." `role="alert"`, stays | nothing |
| `refused > 0` | "2 sets couldn’t be saved." | the list |
| `needsLogin` | "You’ve been logged out. Your sets are safe here. Log in when you’re done." | `/login?again=1&next=<here>` |
| offline | the kit's own line, already in `Screen` | |

**`RefusedSheet`** "Not saved": a row per write, "Back squat, set 2, 110 kg × 3" and the server's words; **Try again** (all, `retryRefused`), and per row **Throw away** with `ask` `danger`. Export it: squad A opens it from the offline line too. A refused set keeps its tick with a red `!` beside the number, name "not saved".

## Edge cases

**5, 7** above. **14** `full`. **22, 23** `useRest`: check with a locked screen and a moved clock. **24** dock. **25** always something visible. **27** wake lock. **42** the page never jumps to login. **43** the login line.

## Prove it

On 4120, 390 px:
1. Rest of 2 min, lock the phone or hide the tab for a minute: right time on return. Clock an hour ahead and an hour back: never below 0, never over 2:00 (override `Date.now` in the console instead of moving the real clock).
2. Tick, `down`: Home with the red bar, last card not hidden. Wait for zero on Friends: "Rest’s over". Tap: the exact set.
3. +30 s ten times, Skip rest: stays in the workout.
4. Two tabs, tick in one, type in the other: both kept, and the line shows.
5. `localStorage` filled up by a script: the red sentence at once; free it: gone, sets saved.
6. Delete the token in the browser: tick two sets, the login line shows, log in, both arrive.
7. Set the last set's time to yesterday in the working copy: "Still going?", all three answers.
8. `prefers-reduced-motion`: no pulse. Screen reader reads "Rest’s over" once, not every second.
9. `bash tools/check.sh`: ALL CHECKS PASS.

Delete `active-session-bar.tsx`, `rest-timer.tsx` and the old bar's line in the old layout once `AppFrame` has the dock.

## Not in this piece

Pushes at the end of a rest while the app is closed: the web cannot do that without a server.

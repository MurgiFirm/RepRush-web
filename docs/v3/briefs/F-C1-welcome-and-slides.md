# F-C1: welcome and the four slides

**Needs** kit A1, A3 and A4, and the body map (F-D1). Not A2. Not F-C0. Beside F-C2. Frontend only.

**Goal.** The first minute: a stranger opens RepRush, sees what it is, and gets to sign up. Five screens, no server calls.

**Screens:** `welcome` `/welcome`; `climb` `whole` `plan` `allin` `/welcome?slide=1` to `4`.

## Read first

- `docs/v3/DESIGN.md`; `docs/v3/contracts/kit.md`: `Screen`, `Button`, `RankPlate`, `Progress`, `Card`, `Rep`, `Wordmark`, `Flame`, `Tick`, `useGo`, `useBack`, `enter`. `docs/v3/contracts/strength.md` section 4: `BodyMap`.
- Look: `docs/brand-anime/round-3/build/screens-a.js` 14–23. Picture: `docs/brand-anime/round-3/preview/onboarding.png`.
- `frontend/src/app/welcome/page.tsx` 879–965: who may see what, and the wait for `ClerkBridge`. `layout.tsx` beside it already gives `<main>`.
- `frontend/src/lib/referral.ts`: an invite link is `/welcome?ref=CODE`.

## Build

1. `git mv app/welcome/page.tsx app/welcome/old-setup.tsx`, exported as `OldSetup`. It is only drawn for someone logged in now. Change nothing else in it; F-C4 deletes it.
2. New `app/welcome/page.tsx`: one small component that reads the address and draws one thing. `useSearchParams` needs a `<Suspense>` around it, or `next build` fails.

| Who | Address | Draws |
|---|---|---|
| Still loading, or Clerk is logged in and we have no `user` yet (12 s at most) | any | `RepLifting height={150}` centred, after 150 ms |
| Logged in | `?setup`, or `setupInProgress()` | `OldSetup` |
| Logged in | anything else | replace with `/home` |
| Signed out | `?slide=1` to `4` | that slide |
| Signed out | anything else | `welcome` |

   Decide once per login change, not on every render: `OldSetup` calls `refresh()` itself and must not be thrown out half way. Call `captureReferralCode()` first, in an effect.
3. `components/start/welcome.tsx`, `components/start/slides.tsx`.
4. Pictures: turn `docs/brand-anime/round-3/mood/gym.jpg` into `frontend/public/start/gym.webp`, 900 px wide, under 60 KB, with Pillow.

In the app type ’ in words, never '.

### `welcome`

`Screen title="RepRush" bleed`. The gym picture at the top, half the height of the screen, 500 px at most, `object-fit: cover`, `alt=""`; `Rep pose="lift-6"` standing in front of it, `eager`. Under it `Wordmark` and, in `text-mute`, "Every set you log earns a rank.", "Yes, even the ugly ones." On a screen under 640 px high the picture gives way, never the words or buttons.

| Control | Goes to |
|---|---|
| "Get started" | `/welcome?slide=1` |
| "I have an account", `line` | `/login` |

No back arrow.

### The slides

`top`: four dots, the current one a longer `rush` bar, and "Skip" on the right, a `quiet` small `Button`. Middle: the art. Then the title in `t-d1` and the text in `text-mute`. `foot`: one button.

| Slide | Art | Title | Text |
|---|---|---|---|
| `climb` | Eight `RankPlate`s, four in a row, divisions I II III I II III I and Olympian, each with its name in `t-xs`; under them `Rep pose="point" height={160}` | Climb the ranks. | Eight tiers from Bronze to Olympian. Your numbers decide, not your outfit. |
| `whole` | `BodyFit side="both" height={320}`, `figure="man"`, `fills` below, `label` "Example: each muscle in the colour of its rank" | See your whole body. | Every muscle gets its own rank. Skipped legs show up. Everyone can tell. |
| `plan` | `Card`: "Today, about 55 min" in `text-rush-text`, "Leg day" in `t-d2`, three `Progress size="small"`: Quads 46, Glutes 31, Hamstrings 23, the number beside the name, the bar twice as long. Under it `Rep pose="clipboard" height={170}` | A plan built for you. | We pick what’s rested and what’s lagging. You just turn up. |
| `allin` | `Card`: "Bench press", "Set 2 of 3", a green row "80 kg × 6" with `Tick on`. `Card`: `Flame` 48, "12" in `t-d2`, "day streak". Under them `Rep pose="fire" height={170}` | Log it. Rank it. Repeat. | Sets, streaks and friends in one app. No calorie counting, promise. |

`fills`: gold quads front_delt biceps traps triceps glutes lower_back; platinum upper_chest mid_chest lower_chest; silver abs side_delt obliques adductors lats hamstrings upper_back; bronze forearms calves rear_delt neck.

| Control | Goes to |
|---|---|
| "Next" on 1, 2, 3 | the next slide |
| "Let’s go" on 4 | `/sign-up` |
| "Skip" on every slide | `/sign-up` |
| Swipe left | as Next, but on slide 4 it does nothing: a stray swipe must not leave the slides |
| Swipe right | the slide before; on slide 1 nothing |
| The phone's own Back | one slide back, from slide 1 to `welcome` |

- Next pushes an address each time, so Back works. A swipe right is `useBack(<the slide before>)`.
- A swipe counts when it moves more than 60 px sideways and more sideways than down. The art follows the finger; with less motion it does not. Leave the first 24 px at the screen's edges alone: that is the iPhone's own back swipe.
- Left and right arrow keys do the same. The dots are not buttons: `role="img"`, "Slide 2 of 4".
- Announce the new title on a change: focus goes to the hidden `<h1>`.
- Load the next slide's pictures while this one is shown.

## States

There is nothing to load and nothing to fail. Offline everything works; the kit's offline line shows by itself.

## Edge cases

**40** Back. **73** a remembered link is untouched here. **95** 320, 390 and 430 px, sideways and on a desktop: the 480 px column, and at 320 by 568 the buttons are visible without scrolling. **96** at 200% text the art shrinks first, then the page scrolls. **99** less motion. **100** arrows, focus, names.

## Prove it

`bash tools/check.sh quick && node tools/stack.mjs up <your copy> --build`. In Chrome at 390 px, Ink and Chalk, next to `preview/onboarding.png`:

1. `/welcome` → Get started → Next, Next, Next → Let's go: `/sign-up`. Back four times: each slide in turn.
2. Skip on slide 2: `/sign-up`; Back: slide 2 again.
3. Swipe both ways, also on slide 1 and 4. Keyboard only, the whole way.
4. `/welcome?slide=9`, `?slide=abc`: `welcome`. `/welcome?ref=ABC123`: `localStorage.reprush_referral_code` is `ABC123`.
5. Logged in as `maya@`: `/welcome` and `/welcome?slide=2` go to `/home`. `/welcome?setup=1` still opens the old questions.
6. 320 by 568 and 200% text. No console errors. Then `node tools/stack.mjs down <your copy> && bash tools/check.sh`.

## Not in this piece

Sign up and log in (F-C2). The questions (F-C4). Slides for somebody who came by invite and is already logged in: F-C4 opens them.

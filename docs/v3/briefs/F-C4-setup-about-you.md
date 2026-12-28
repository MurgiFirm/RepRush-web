# F-C4: setup, and the questions about you

**Needs** F-C0, F-C1, F-C2 and kit A1, A2, A3. F-C5, F-C6 and F-C7 wait for it and then run side by side. Frontend only.

**Goal.** Replace the old question page with one that keeps every answer the moment Next is tapped and continues there tomorrow. This piece builds the frame and the first nine screens; the other steps get a plain stand-in.

**Screens:** `meet` `name` `exp` `goal` `commit` `sex` `height` `weight` `age`, all `/welcome?setup=<id>`; and `tooyoung` `/welcome?young`, which the design lacks.

## Read first

- `frontend/src/lib/setup.ts` and `use-setup.ts` (F-C0). `STEPS` has the order, every back arrow and every percentage. **Never write those in a screen.**
- `docs/v3/contracts/kit.md`: `Screen`, `StepBar`, `Say`, `OptionList`, `Ruler`, `Wheel`, `TextField`, `ask`, `useGo`, `useBack`.
- `frontend/src/app/welcome/page.tsx` as F-C1 left it. `frontend/src/lib/next-path.ts`: `landing`.
- Look: `docs/brand-anime/round-3/build/screens-a.js` 7–11 and 26–37. Picture: `preview/onboarding.png`.

## Build

### 1. Who sees what, `app/welcome/page.tsx`

| Who | Address | Draws |
|---|---|---|
| Loading | any | as F-C1 |
| Signed out | `?young` | `tooyoung` |
| Signed out | `?setup…` | replace with `/login` when `anyoneOpen()`, else `/welcome` |
| Signed out | else | F-C1 |
| Logged in, setup owed | `?slide=1` to `4` | that slide: people who were invited see them now. "Skip" and "Let’s go" → `/welcome?setup=meet` |
| Logged in, setup owed | else | `<Setup/>` |
| Logged in, nothing owed | any | replace with `landing(user)` |

"Setup owed" is `setupStatus(user.id) !== null`.

### 2. `components/setup/setup.tsx`

- Reads `?setup=`. Not a step, or not `allowed(step, status, answers)`: replace with `hrefOf(resumeAt(status, answers))`. So `/welcome?setup=1`, a typed address and an old bookmark all end at the right question.
- Draws the component for that step, keyed by step id, from four maps: `STEPS_YOU` in `steps/you.tsx`, `STEPS_TRAINING` in `steps/training.tsx`, `STEPS_MOMENTS` in `steps/moments.tsx`, `STEPS_ARRIVAL` in `steps/arrival.tsx`. **Create all four files.** The last three hold `<StandIn/>` for each of their steps: the step's id as title, and "Next" that saves the first allowed value (`equip` all, `limits` `[]`, `mind` and `energy` null) or just goes on. F-C5, F-C6 and F-C7 each replace exactly one file, so they never meet.
- `building`'s stand-in calls `finish()`. `hello`'s calls `closeSetup(id)` and goes to `takeNext() ?? '/home'`, because there is no tour yet. `tour` is no step on this page: `/welcome?setup=tour` is replaced with `/home?tour`.
- Gives the steps `useSetup()` and `go` through a context.

### 3. `components/setup/question.tsx`

```tsx
<Question id="exp" title="Experience" pose="face-wink" say="How long have you been lifting, Sam? Be honest."
          ready={value !== null} why="Pick one first." onNext={() => setup.save('exp', value)} onSkip? next="Next">
```

`Screen` with `StepBar value={pct} onBack={useBack(hrefOf(back))}`, `Say`, the children with `enter()`, and in `foot` the button. `onNext` gives the next step; `Question` goes to `hrefOf(it)` with a push, so the phone's Back is one step back too. `onSkip` adds "Skip", `quiet`, under the button. No arrow when `back` is null: squad A makes `onBack` optional in `StepBar`; until then draw `Progress` alone in `top`.

- Every screen starts from the stored answer. **Choosing never moves on by itself.** Nothing is stored before Next.
- `problem` from the hook shows as a `role="alert"` line above the button.
- A new question puts focus on its hidden `<h1>`; `name` puts it in the field.

### 4. `components/setup/setup-gate.tsx`

The app icon opens `/home`, not `/`, so checking only `/` would miss most people. Returns null. When `setupHref(user.id)` is not null and the path is or is under `/home /workout /ranks /friends /profile /settings /notifications`: `router.replace` there. Not under `/workout/session`, not while `getActiveSession()` has something, and not on `/home` with `?tour`. Drawn by `AuthProvider` beside `children`, with `user` and `loading` as props, so the two files don't import each other in a circle.

`app/page.tsx`: signed out `/welcome`, else `landing(user)`.

### 5. Remove the old page

`old-setup.tsx` goes. `config.ts` keeps only `AVATARS`, which `profile/edit.tsx` still imports. Drop `reprush_onboarding_v2` from storage for anybody logged in. Somebody half way through the *old* questions when this arrives goes Home.

## The screens

Back arrows come from `STEPS`; they are listed here to test against.

| Step | Back → | Rep | Main button → |
|---|---|---|---|
| `meet` | none | `idle` 340 px, `Bubble`: "Hey. I’m Rep. A few quick questions, then we lift." | "Fine, ask me" → `name` |
| `name` | `meet` | `face-smirk`: "What do I shout when you’re on your last rep?" | "Next" → `exp` |
| `exp` | `name` | `face-wink`: "How long have you been lifting, Sam? Be honest." | "Next" → `goal` |
| `goal` | `exp` | `point`: "What are we chasing?" | "Next" → `commit` |
| `commit` | `goal` | `flex` 310 px in a ring. No bubble | "Hold to commit" → `sex` |
| `sex` | `goal` | `clipboard`: "This sets your strength standards. Nothing else." | "Next" → `height` |
| `height` | `sex` | `face-shock`: "How tall? Standing up straight." | "Next" → `weight` |
| `weight` | `height` | `face-smirk`: "And your bodyweight? Ranks are pound for pound, so it matters." | "Next" → `age` |
| `age` | `weight` | `face-laugh`: "Age? Standards shift a little as you get wiser." | "Next" → `aboutyou` |

**`name`.** `TextField label="Your name" max={40} autoComplete="given-name"`. Starts with the stored answer, else `user.name` unless it is `NO_NAME`. Saved trimmed, with runs of spaces made one. Any script, emoji and one letter are fine. Empty: `why` "Type a name first." Enter is Next.

**In `exp` and later**, "Sam" is the first word of their name, cut to 12 letters with "…".

**`exp`.** `OptionList`: Never trained, "Everyone starts here", `never`; Beginner, "Under a year", `beginner`; Intermediate, "One to three years", `intermediate`; Advanced, "Three years or more", `advanced`.

**`goal`.** Build muscle `muscle` `dumbbell`; Get stronger `strength` `plate`; Lose fat `fat_loss` `scale`; Stay healthy `health` `heart`; Get more athletic `athletic` `timer`.

**`commit`.** Title "Shake on it." in `t-d1`, "Press and hold my fist. No take-backs." `components/setup/hold.tsx`: one control in two places, the picture and the button, with the same handlers. The picture is hidden from screen readers.

- Press and hold 1.2 s: the ring fills, `feel('commit')`, `save('commit', true)`, on to `sex`. Let go early: the ring runs back in 200 ms.
- **Another way for everyone** (case 41): a short press, Enter, or a screen reader's tap makes the line under the title read "Hold it, or press once more." and a second one within 5 s counts as the handshake. Holding Space 1.2 s works too; a key that repeats is one press.
- Stop on `pointercancel`, `blur` and a hidden page. `onContextMenu` prevented, `user-select: none`, `touch-action: none` on the picture, or a long press opens the phone's menu.
- The ring is an SVG circle with `stroke-dashoffset`, the one exception to "only transform and opacity". With less motion it appears full.
- Coming back later: "We shook on it." and a normal "Next".

**`sex`.** `components/setup/pick-grid.tsx`: one `radiogroup` of picture cards, two in a row, with `wide` for a full row. Male with `/rep/av-omar.webp`, Female with `/rep/av-nia.webp`, and wide: "Average of both", "Use a blended standard". Values `male female average`. Chosen: `rush` border and tick. Arrow keys move and choose. F-C5 uses the same grid.

**`height`.** `Ruler label="Height"`, `units` `cm` and `ft`. Kept in state as `{ cm, units }`.

| | Shown | Range | On change |
|---|---|---|---|
| metric | whole cm | 90–250 | `cm = n` |
| imperial | whole inches, `format` `feetInches`, `unit` "" | 36–98 | `cm = heightFromIn(n)` |

**Switching units changes `units` and nothing else.** Start: 175 cm, or 5′ 9″ in ft when `navigator.language` is `en-US`.

**`weight`.** The same with `{ kg, units }`, `kg` 25–300 and `lb` 55–660, `weightFromLb`. Opens in the unit chosen for height. Start: 75 kg or 165 lb. Under it "Only you see this. Change it any time."

**`age`.** `Wheel` 5 to 100, starting at the stored age (`ageFrom`), else 25. Saves `{ birthDate: birthDateFromAge(n) }`. Under `MIN_AGE`, Next saves nothing and asks:

`ask({ pose: 'face-shock', title: 'You’re 12?', body: 'RepRush is for people aged 13 and up.', yes: 'Yes, I’m 12', no: 'I picked the wrong age', danger: true })`

| Answer | Then |
|---|---|
| "I picked the wrong age", or closed | the wheel, as it was |
| "Yes, I’m 12" | `setupApi.tooYoung(birthDate)`, `logout()`, `/welcome?young` with replace. The age is not written to the phone. If the call fails: `toast("That didn’t work. Check your signal and try again.", { bad: true })`, still on `age` |

While that runs, `<Setup/>` must not react to `user` turning null.

New `lib/api/setup.ts`, imported by its path: `tooYoung: () => sample({ ok: true }) // SAMPLE: POST /auth/too-young { birthDate }`. Until the real one lands the account is **not** deleted. Logging in with it again leads back to `age`, because its id stays in the list. Don't call `closeSetup` here.

**`tooyoung`**, `/welcome?young`, signed out. `Screen center`, `EmptyState pose="wave"`, "See you at 13.", "RepRush is for people aged 13 and up. We’ve deleted your sign-up." "OK" → `/welcome`. No back arrow. The phone's Back also ends at `/welcome`.

## States

- Offline: every screen works, the kit's line shows. Nothing is lost, and nobody waits.
- Login ran out half way: `useAuth().user` becomes null here, so the first table sends them to `/login`, and `landing` brings them back to the same question.
- Phone storage off: works until the app is closed.

## Edge cases

**28** closing at any step. **35** 1 letter, 40 letters, 🏋️, ইশিতা, محمد, as answers and inside Rep's line. **37** `tooyoung`. **38 39** `setup.ts` and the rules above. **40** arrow and phone Back at every step, answers kept. **41** three ways. **44** a second person on the phone starts empty. **46** the wide card. **91 92 95 96 97 99 100**.

## Prove it

`node tools/checks/setup-rules.mjs && bash tools/check.sh quick && node tools/stack.mjs up <your copy> --build`. In Chrome at 390 px, Ink and Chalk, beside `preview/onboarding.png`:

1. Sign up, answer to `weight`, close the tab, open `/home`: `weight`. Back through every screen: each shows its answer.
2. `/auth/me` in the network panel after `age`: name, experience, goal, `heightCm`, `weightKg`, `birthDate`, units. With "Average of both" `sex` stays null: expected today.
3. Browser Back from `goal`: `exp`, `name`, `meet`. Forward again. Typing `?setup=equip` early: the current question.
4. 5′ 10″, switch units ten times, Next, Back: 5′ 10″, and `heightCm` is 177.8.
5. `commit`: hold; two short presses; Enter twice; Space held. Let go at half: it runs back.
6. Offline from `exp` to `age`, reload, go online: `waiting` ends at 0 and `/auth/me` has it all.
7. Age 12: both answers. Then log in with that account: `age` again.
8. Log out half way, log in: the same question, answers there, `commit` not asked twice.
9. `test@`, `maya@`, `admin@`: never see setup, also with `localStorage.reprush_onboarding_v2 = '{"step":5,"answers":{}}'`.
10. 320 by 568, 200% text, keyboard only. No console errors. Then `node tools/stack.mjs down <your copy> && bash tools/check.sh`.

## Not in this piece

The real screens for the other steps. The server's `/onboarding`. "Average of both" in the ranks (squad D).

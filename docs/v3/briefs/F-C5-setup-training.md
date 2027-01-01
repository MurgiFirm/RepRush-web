# F-C5: the questions about your training

**Needs** F-C4 and kit A1, A2, A3, A4 (only `Portrait` from A4). Beside F-C3, F-C6, F-C7. Frontend only.

**Goal.** The last seven questions, which decide what the first workout looks like.

**Screens:** `avatar` `mind` `limits` `energy` `hasplan` `where` `equip`, all `/welcome?setup=<id>`.

## Your files

`components/setup/steps/training.tsx`, replacing the stand-ins, and `components/setup/battery.tsx`. `Question`, `PickGrid` and the hook are F-C4's: use them, and report what is missing.

## Read first

`components/setup/steps/you.tsx`: do it the same way. `docs/v3/contracts/kit.md`: `OptionList`, `OptionSet`, `ChipSet`, `Portrait`. Look: `docs/brand-anime/round-3/build/screens-a.js` 38–50. `docs/v3/DECISIONS.md`: 8 equipment types, not 97 (PLAN decision 6).

## The screens

| Step | Back → | Rep | Main button → | Skip |
|---|---|---|---|---|
| `avatar` | `age` | none | "That’s me" → `gotlifter` | |
| `mind` | `avatar` | `face-smirk`: "How often do you think about getting in shape?" | "Next" → `limits` | → `limits` |
| `limits` | `mind` | `clipboard`: "Anything I should go easy on? I’ll swap those lifts out." | "Next" → `energy` | |
| `energy` | `limits` | `face-sleepy`: "What’s your battery like most days?" | "Next" → `quote` | → `quote` |
| `hasplan` | `quote` | `clipboard`: "Already following a programme?" | "Next" → `where` | |
| `where` | `hasplan` | `point`: "Where do you train?" | "Next" → `equip` | |
| `equip` | `where` | none | "Use these" → `building` | |

Tapping a choice selects it and stays. Nothing chosen: the button's `why` is "Pick one first."

**`avatar`.** "Pick your lifter." in `t-d1`, "This is who your friends lose to." `PickGrid`, two in a row, six cards in this order: `dev nia leo mara omar yuki`, each a `Portrait height={150}` with the name as its label for screen readers. Chosen: a 5 px `rush` border and a tick. Nobody is chosen at first. `why`: "Pick a face first." An invited account can still have an old mascot id: count it as no choice.

**`mind`.** Every day, "Same", `constantly`; A few times a week `often`; Now and then `sometimes`; Only when stairs happen `rarely`. Skip saves `null`. Coming back after a skip shows nothing chosen.

**`limits`.** `OptionSet`: Back, Knees, Shoulders, Wrists, "Nothing, I’m fine". "Nothing" clears the others, and any other clears "Nothing". Saves `[]` for it. `why`: "Pick at least one, or Nothing."

**`energy`.** `Battery level={…}` as `art`: Running on fumes `empty`, red; Half charged `low`, fire; Pretty good `ok` and Fully charged `high`, green. Skip saves `null`.

**`hasplan`.** Yes, I’ll add mine, "Build it as a routine", icon `list`, `yes`; No, build me one, "Takes about ten seconds", icon `dumbbell`, `no`. `yes` opens New routine after the tour (F-C7).

**`where`.** Big gym `big_gym`, Small gym `small_gym`, Home `home`, Outdoors `outdoors`, Travelling `travelling`.

**`equip`.** "What have you got?" in `t-d2`, and on the right "5 of 8" in `text-mute`, said aloud when it changes (`aria-live="polite"`). Four `ChipSet`s with their heading:

| Group | Chips |
|---|---|
| Bars and plates | Barbell `barbell`, Weight plates `plate` |
| Small weights | Dumbbells `dumbbell`, Kettlebells `kettlebell` |
| Machines and cables | Machines `machine`, Cables `cable` |
| Anywhere | Bands `band`, Bodyweight `bodyweight` |

- No stored answer: start from the place. `big_gym` all eight; `small_gym` barbell plate dumbbell machine bodyweight; `home` dumbbell kettlebell band bodyweight; `outdoors` and `travelling` band bodyweight.
- Stored answer: show that, **also when the place was changed since**. Then a `quiet` button "Use the usual kit for a small gym" puts the preset in.
- None chosen: `why` "Pick at least one. Bodyweight counts."

## Edge cases

**28 40** as F-C4. **91** offline. **92** the button's lock. **95** three chips wrap at 320 px, the six faces stay two in a row. **96 99 100**.

## Prove it

`bash tools/check.sh quick && node tools/stack.mjs up <your copy> --build`. In Chrome at 390 px, Ink and Chalk, beside `preview/onboarding.png`:

1. A new account through all seven, then `/auth/me`: `avatarId`, `limitations`, `trainingLocation`, `equipment`. "Nothing" gives `"[]"`.
2. `where` Home, equip as offered, back, `where` Big gym, forward: the old choice stays and the button offers the gym's.
3. Skip `mind`: `limits`; reload: still `limits`.
4. Keyboard only; 320 px; 200% text. No console errors.
5. `/home` afterwards draws (the new `avatarId` in the old shell, F-C0 step 5). `node tools/stack.mjs down <your copy> && bash tools/check.sh`.

## Not in this piece

`gotlifter` and `quote` (F-C6). Changing the lifter later (squad E's Edit profile).

# F-C6: the moments between the questions

**Needs** F-C4 and kit A1, A3, A4. Not A2's pickers. Beside F-C3, F-C5, F-C7. Frontend only.

**Goal.** Five short breaks that keep the questions from feeling like a form.

**Screens:** `aboutyou` `gotlifter` `quote` `systems` `path`, all `/welcome?setup=<id>`.

## Your file

`components/setup/steps/moments.tsx`, replacing the stand-ins.

## Read first

`docs/v3/contracts/kit.md`: `Screen tone="edge"`, `Moment`, `Bubble`, `Rep`, `RankPlate`. `DESIGN.md`: rays belong to wins, one bubble per screen. Look: `docs/brand-anime/round-3/build/screens-a.js` 43–45 and `screens-c.js` 32–34 and `path`.

## The screens

None of them stores an answer; the buttons go to `hrefOf(nextStep(id))`. Only `quote` has the arrow and the bar. On the others the phone's own Back goes to the question before.

| Step | Back → | Shows | Buttons |
|---|---|---|---|
| `aboutyou` | none | `Screen tone="edge"`: "Enough maths." and "Now, you." as two `t-d1` lines, "Pick a face for the leaderboard.", `Rep pose="flex" height={340}` standing on the button | "Show me the faces", `chalk` → `avatar` |
| `gotlifter` | none | `Moment tone="orange"`, their lifter on the rays, "Looking strong.", "You can change your lifter any time." | "That’s me" → `mind` |
| `quote` | `energy` | `Question` without `say`: "Sound familiar?" in `text-mute`, `Bubble side="none"` in `t-d2`: "“I start strong, then vanish by week three.”", `Rep pose="sad" height={280}` | "Not me", `line`, and "Ouch, yes", `chalk`, side by side with `grow`. Both → `systems` |
| `systems` | none | `Screen tone="edge"`: "Motivation quits." and "Habits don’t." as two `t-d1` lines, "So we don’t wait until you feel like it. We make showing up the easy part.", `Rep pose="run" height={320}` | "Makes sense", `chalk` → `path` |
| `path` | none | "Here’s the road." in `t-d1`, "Small weekly wins. That’s the whole trick." and the four rows below | "I’m in" → `hasplan` |

- The two big lines are one `<h1>`, the first one on this screen that people see: give `Screen` the same words as `title` and hide the visible copy from screen readers.
- `gotlifter`: `<img src="/rep/av-<id>.webp">` 320 px high with its size set, `alt` the lifter's name, landing with `land()`. A photo from Google is not shown here: this is about the lifter. `feel('tick')` once. No answer for `avatar` (should not happen): go to `avatar`.
- `quote`: which one they press is not kept. Nothing would read it.
- `path`, an ordered list, each row a little further right, 0, 20, 40 and 60 px, 0 for all at 320 px:

| Plate, 72 | When, `text-rush-text` | What, `t-d3` |
|---|---|---|
| Bronze II | Week 1 | Learn the lifts |
| Silver I | Month 1 | First rank up |
| Silver III | Month 3 | Your lifts feel easy |
| Gold II | Month 6 | New T-shirt size |

- Pictures shrink before words or buttons do: at 320 by 568 all buttons show without scrolling.
- Opened out of turn, `Setup` already sends people to the right question.

## Edge cases

**40** phone Back on each. **95 96** as above. **99** nothing lands or turns with less motion. **100** one `<h1>`, plates named.

## Prove it

`bash tools/check.sh quick && node tools/stack.mjs up <your copy> --build`. In Chrome at 390 px, Ink and Chalk, beside `preview/onboarding.png`: walk `age` to `where` with a new account, forward and with the phone's Back; reload on each moment: it stays. The deep red has `chalk` text at 4.5 to 1 or better. 320 by 568, 200% text, less motion. No console errors. Then `node tools/stack.mjs down <your copy> && bash tools/check.sh`.

## Not in this piece

Any question. The rank reveal, which left setup (Phase 3, Ranks).

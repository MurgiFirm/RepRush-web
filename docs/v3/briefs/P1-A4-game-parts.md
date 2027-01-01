# P1-A4: ranks, sets, people, charts and numbers

**After P1-A1. Built at the same time as A2 and A3, in another copy.** Frontend only. No server change.

**Goal.** Build the parts that make this RepRush: the rank plate, the set row, people, medals and charts. And one set of functions that writes every weight, date and time, so kilos and pounds are right on all screens at once.

## Your files, and nobody else's

| Yours | Not yours |
|---|---|
| everything in `frontend/src/components/kit/game/` | any other folder in `kit/`, `kit.css`, `types.ts`, `kit/index.ts` |
| `frontend/src/components/kit/demo/game.tsx` | the other demo files, `app/kitchen-sink/` |
| `tools/checks/kit-game.mjs` | `lib/units.ts`, `lib/ranks.ts`: import, don't edit |

`kit/index.ts` already exports your folder, and `/kitchen-sink` already shows `DemoGame`. A1 left `tiers.ts` (`TIER_HEX`, `toneColor`), `progress.tsx` and `avatar.tsx`, finished: they are yours now, keep names and props. `Rays` and `Moment` are A3's, rows and cards are A2's: don't import either, their folders are being written while you work. You may use `kit/base` and `useGo` from `../shell/nav`. For styling Tailwind can't do: `game/game.css`, imported in `game/index.ts`, classes starting with `kg-`.

## Read first

- `docs/v3/contracts/kit.md`: "Game parts" and the formatters under "Hooks and formatters". Names and props there are law.
- `docs/v3/DESIGN.md`.
- Looks, in `docs/brand-anime/round-3/build/`: `kit.js` 34–46 `poly`, `plate`, `shade`, `rn`; 73 `rays`. `boards.js`: the set row (`setRow`), "Rank to beat", "Medals". `screens-a.js` 67–70 the set row in its card, 79 `st`, 81 `lp`, 91 `week`, 95 `medal`. `screens-b.js` 8 `gauge`, 9 `bars`, 10 `line`, 40 `lrow`, 47 the donut. `screens-c.js` 23 `portrait`.
- `frontend/src/lib/ranks.ts`: `Rank`, `Tier`, `rankLabel`, `ROMAN`. `frontend/src/lib/units.ts` 1–115. `frontend/src/lib/feedback.ts` 30–45 `getPrefs`.

## Build

### `format.ts` (pure, with `__selfcheck()`) and `use-format.ts`

`formats(unit: 'metric' | 'imperial')` returns the object in the contract; `useFormat()` is metric on the first render, then follows `getPrefs().units`, and changes live on the window events `reprush:prefs` and `storage`. Use the constants in `lib/units.ts`. Always `en-US` grouping.

| Function | Rule | Examples |
|---|---|---|
| `weight` | kg up to 2 places, lb 1, no trailing zeros | 82.5 → "82.5 kg", "181.9 lb"; 61.25 → "61.25 kg"; 1100 → "1,100 kg" |
| `set` | weight × reps, U+00D7 with spaces. 0 kg: only reps. `bodyweight` with weight: a plus | "110 kg × 3", "8 reps", "1 rep", "+10 kg × 6" |
| `volume` | kg: whole below 1,000, then tonnes, one place below 100 t, whole above. lb: whole, from a million "2.8M lb" | "640 kg", "9.4 t", "1,285 t", "21,605 lb" |
| `length`, `height` | cm whole for height, one place for length; inches one place; feet with ′ and ″, and 71.6 in is "6′ 0″", never "5′ 12″" | "178 cm", "5′ 10″", "33.1 in" |
| `toKg` | rounded to 0.01 kg | 135 lb → 61.23 |
| `fromKg` | the number for an input: 2 places kg, 1 lb | 61.23 → 135 |
| `num` | grouped; from a million one place and M; from 10 million none | "1,912", "1.3M" |
| `day`, `ago`, `left`, `mins`, `clock` | as in the contract. `YYYY-MM-DD` is a local day, never UTC. Compare calendar days, not hours, so a day of 23 or 25 hours is right. `left` never goes below "1 min", and is "0 min" at zero. A time up to 5 minutes ahead is "Just now" | |

Nonsense in (null, NaN, a bad date) gives "–", never "NaN kg" or "Invalid Date". `num` and the dates take an optional `now` last, for the check. A round trip must not drift: for every 0.5 lb from 45 to 700, `fromKg(toKg(x)) === x`. `parseNum` is A2's.

### Ranks

- `RankPlate`: `plate` from the design, exactly, sizes 24 to 230. `null`: the grey "?" plate. `ghost`: the tier's own shape, greyed, no "?". Olympian has a star and no bars. `role="img"`, label "Gold II" or "Not ranked yet". Every plate is different by outline or bars, not only by colour. Memoised: a list holds 50.
- `LiftRow`: `lp`. Name up to two lines, the LP bar in the tier colour, "71 LP" on the right, `rankLabel` or `note` under it. `gain` shows "+66 LP" in `done-text`, `null` rank shows "Unranked" in `mute`.
- `RankToBeat`: plate 46, label and target, bar in the tier colour. When `progress` passes 100 the bar fills and the plate does `pop()` once.

### Sets

- `SetHead` and `SetRow` share one grid, so columns line up: number 26, last 62, weight and reps equal, tick 44, gaps 8. `weightless` drops the weight column. At 320 px "last" goes under the number instead of being cut.
- `SetRow`: cells are buttons of 44 px. `active` with `cell` has the 3 px `rush` border. `done`: green row and tick. Warm-up "W" is in `mute`. The tick is a button, "Mark set 2 done" or "Undo set 2", `aria-pressed`, with a pop on turning on. It calls `onTick` once per tap and draws only from `state`: no copy of its own, so an un-tick from another phone shows (case 5).
- Cells say "Weight, set 2, 110 kg". `last` is shown as given.
- `onRemove`: swipe left past 40% removes, less springs back, vertical scrolling always wins. Its visible twin: tapping the set number slides the same red "Remove" button in; Delete on the keyboard does the same. The caller shows Undo.

### People

- `Avatar`: add `live`, a green dot with a `page`-coloured ring, and ", training now" in the name for screen readers. `border`: a 2 px frame in the colour given. `Portrait`: `banner` (a CSS `background` value: a colour or a gradient) or else the lifter's colour, radius 22, the figure standing on the bottom edge; a photo covers it.
- `PersonRow`: avatar 48, name in 700, sub, `end`. `BoardRow`: place, avatar 42, name, plate 34, value; `me` is a red row with `ink` text. Places up to 9,999 fit. A masked person has no press and is not a button.

### Medals, tiles, charts

- `Medal`: `medal`. Colours: bronze, silver, gold, platinum from the tiers, mythic #8B8CF7, fire #FF8A1F. `off` greyed. `crown target heart mountain biceps` and the rest come from `Glyph`; `flame` uses the flame path, not the glyph.
- `StatTile` and `TileRow`: tiles of equal width; the value is one line in `t-d2`, stepping down to `t-d3` and `t-d4` when it does not fit, never cut. Put `label` second in reading order, "148, Workouts".
- `Gauge Bars Line Donut Week Flame`: SVG drawn from the numbers, `width: 100%` with the given height. Empty data, one point, all zeros and one huge value must each look right: a flat line sits in the middle, zero bars show a 4 px stub. `Bars` marks one with `mark` in `rush`; the rest `mute`. `Line` puts a dashed `mute` line at `target` and a dotted `rush` line to `forecast`, inside the frame. `Donut` leaves 2° gaps and draws a full ring for one part.
- Every chart: `role="img"` with `label`, and a visually hidden list of its values. No tooltips, no recharts.
- `Week`: 7 circles, 40 px, narrower at 320 px. `done` is `fire` with a tick, `frozen` #96E3FA with a snowflake drawn inline, `rest` `raise` with a dash, `missed` empty with a `line` border, `none` for days to come. `today` has the ring. `first` decides the letters. Each circle has a name: "Tuesday, done".

### Demo

`demo/game.tsx`: "Rank plate, eight tiers and three divisions" and "Set row" first, laid out as in `components.png`, then Rank to beat and Medals. Then everything else, each with normal, empty, extreme (1,284,500 kg, 1,000 days, level 100, a 60-letter name, ইশিতা, محمد) and `null` cases. A live set row that ticks, un-ticks and removes. A part "Checks" that runs `format.ts`'s self-check, and a kilos and pounds switch.

`tools/checks/kit-game.mjs`: turns `format.ts` and `lib/units.ts` into JavaScript with `typescript` from `frontend/node_modules` and runs `__selfcheck`, in three time zones by starting itself with `TZ=Asia/Dhaka`, `America/New_York` and `Pacific/Auckland`. Include the days clocks change in 2026 (8 March and 1 November in New York). If `lib/units.ts` pulls in something that needs a browser, keep the two constants it exports as the only import.

## Edge cases

**5** no own state. **10** 0 kg reads "8 reps". **12** W. **50** Olympian and unranked. **54** clock changes. **95** 320 px grid. **96** rows grow. **98** ink on every tier; Titan's name is never set small on red. **99** pops go through `pop()`. **100** names and hidden lists. **101** pounds. **102** big numbers on one line. **35** names.

## Prove it

```bash
node tools/checks/kit-game.mjs        # game ok (3 time zones)
bash tools/check.sh quick && node tools/stack.mjs up <your copy>
```

On `/kitchen-sink?only=game`, Ink and Chalk:

1. Beside `docs/brand-anime/round-3/preview/components.png`: all 22 plates, the three set rows, Rank to beat and the medals match in shape, order and colour.
2. Switch to pounds: every weight on the page changes at once. Back: the same numbers as before.
3. Tick, un-tick and swipe the live set row; do the same with the keyboard.
4. 320 px and 200% text: nothing cut but names, which end in "…". No sideways scroll.
5. Chrome's accessibility tree: each plate, chart and circle has a name; the hidden lists are there.
6. Less motion on: no pops.
7. No console errors. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Rays and win screens (A3). The keypad and plate bar (B). The body map (D). Post and quest cards (E). No existing screen changes.

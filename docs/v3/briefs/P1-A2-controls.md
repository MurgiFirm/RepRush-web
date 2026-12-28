# P1-A2: buttons, fields, pickers and rows

**After P1-A1. Built at the same time as A3 and A4, in another copy.** Frontend only. No server change.

**Goal.** Build every control and row from the contract, so no squad ever makes its own. They must behave the same everywhere: under a thumb, on a keyboard, with a screen reader and at 200% text.

## Your files, and nobody else's

| Yours | Not yours |
|---|---|
| everything in `frontend/src/components/kit/controls/` | any other folder in `kit/`, `kit.css`, `types.ts`, `kit/index.ts` |
| `frontend/src/components/kit/demo/controls.tsx` | the other demo files, `app/kitchen-sink/` |
| `tools/checks/kit-controls.mjs` | |

`kit/index.ts` already exports your folder, and `/kitchen-sink` already shows `DemoControls`. A1 left a first `button.tsx`: finish it, keep its names. You may use anything in `kit/base` plus `useGo` from `../shell/nav`, `toast` from `../shell/toast`, `Avatar` and `Progress`. In your copy `useGo` and `toast` are first versions: call them as the contract says and they will do the full job after the merge. If something you need is missing from another folder, say so in your report.

Styling: Tailwind names from A1 (`bg-surface`, `text-mute`, `rounded-btn`, `t-s`). For what Tailwind can't say, a `controls/controls.css`, imported in `controls/index.ts`, every class starting with `kc-`.

## Read first

- `docs/v3/contracts/kit.md`: "Controls" and "Rows and cards". Props and rules there are law; this brief adds how.
- `docs/v3/DESIGN.md`.
- Looks, in `docs/brand-anime/round-3/build/`: `kit.js` 17–24 (`css`), 54 `btn`, 61 `chips`, 68 `h2`, 69 `li`, 70 `ibox`, 71 `tog`. `screens-a.js` 9 `opt`, 31 `ruler`, 50 `dial`. `screens-c.js` 20 `search`. `screens-a.js` 89 `field`.
- `frontend/src/components/ui/pickers.tsx`: native scroll with snapping. Take its method for `Ruler` and `Wheel`; don't import it.
- `frontend/src/lib/units.ts` 21–30.

## Build

### `press.ts`, used by every tappable part

`usePress({ onPress, href, disabled, why })` returns `{ run, busy, spinning }`.

- `run` does nothing while a promise is out, or for 400 ms after the last run (case 92). A ref holds the lock, because state is one render late.
- `spinning` turns on 300 ms after a promise starts. A rejected promise unlocks and is thrown away quietly: the screen shows its own error.
- With `href` it calls `useGo()`. Render a real `<a href>` so long press and middle click work, and cancel the default click unless Ctrl, Cmd, Shift or the middle button was used.
- `disabled` with `why`: the element keeps `aria-disabled="true"` instead of `disabled`, so it can be reached; pressing it calls `feel('no')` and `toast(why)`. `disabled` alone is truly disabled.
- Fires on `click`, so sliding off cancels and Enter and Space work for free. Never on `pointerdown`.

### Buttons and switches

- `Button`: 56 px high, `small` 40 px with a 44 px touch area (a transparent `::before`). Label in weight 900, 17 px, one line, "…" when too long; at 200% text it grows in height and may wrap to two lines. Spinner: a ring in the text colour, in place of the label, width kept by leaving the label there invisible. `aria-busy` while busy. `disabled` look: `raise` and `mute`. `feel('tick')` on press for `rush` and `chalk`.
- `IconButton`: 44 by 44, `raise`, radius 14, `plain` without the box. `label` is its accessible name. Badge: red dot with the number, "9+" above 9, nothing at 0; the name becomes "Notifications, 3 new".
- `Switch`: `role="switch"`, 52 by 32, touch area 44 high. Green when on, `raise` with a `line` border when off, chalk knob, 160 ms. It shows the new state at once; when the promise rejects it goes back and calls `toast(error.message || "Couldn't save that. Try again.", { bad: true })`. A second tap while saving is kept and sent after, last one wins.

### Choosing

- `Chip`: 36 px look, 44 px touch. On: `fg` background, `page` text. `ChipRow`: `role="radiogroup"`, scrolls sideways with no scrollbar, keeps the chosen one in view, bleeds to the screen edge; `wrap` breaks lines instead. `ChipSet`: `role="group"`, `aria-pressed`, a small tick on chosen ones.
- `SegmentedTabs`: `role="tablist"`, equal widths, the dark pill slides with `layoutId` made from `useId()`. With `href` tabs they are links with `aria-current="page"` and no tab role. Labels shrink to `t-xs` before they cut off; 4 tabs must fit at 320 px.
- `OptionList` (`radiogroup`) and `OptionSet` (`group` of checkboxes): `opt` from the design. Whole card taps. `locked` shows a lock and the words, and taps say them in a toast. Nothing moves on by itself.
- Keys, everywhere in this section: arrows move and choose in single choice, arrows only move in many-choice, Home and End jump, one Tab stop per group.

### Numbers

`number.ts`, pure, with `__selfcheck()`:

- `parseNum(raw): number | null`: trims, takes one comma or one dot as the decimal mark. When both appear, the last one is the decimal mark and the other groups thousands: "1.234,5" and "1,234.5" are 1234.5. One comma followed by exactly three digits, with 1 to 3 digits before it, is a thousand: "1,250" is 1250; "82,5" is 82.5; a leading zero makes it a decimal, "0,125". Also Bangla and Arabic digits. "", "-", "1e5", "12kg" are null.
- `stepTo(value, dir, step, min, max)`: next multiple of `step` counted from `min`, rounded to 4 places, so 0.1 steps never show 0.30000000000000004. A typed value between steps goes to the nearest step in that direction.
- `holdDelay(n)`: 400 ms before the second step, then 120 ms, 60 ms from the 10th, 30 ms from the 30th.

- `Stepper`: a card with the label, the number in `t-d1`, the unit, minus and plus. Hold uses pointer capture and stops on up, cancel, blur or when the page hides. At a limit the button dims and `feel('no')` fires once. Tapping the number turns it into a field with `inputMode="decimal"`, all selected; Enter or leaving saves, clamped; nonsense restores the old number. `role="spinbutton"` with `aria-valuetext`, arrow keys, Page Up and Down for 10 steps.
- `Ruler`: number in `t-d0`, units as chips above, ticks 3 px wide 9 px apart, long every 5th, red line in the middle. **`onChange` fires once per value the user lands on, never because the outside changed `value`**: that loop is how height drifted when switching units ten times (case 39). Draw only the ticks near the middle, at most 60. Tap the number to type it. Same spinbutton keys.
- `Wheel`: 5 rows of 44 px, the middle one in `t-d2` between two lines. Same rules.

### Text

- `TextField`: label above, always visible and tied with `htmlFor`. 56 px, radius 16, `surface`, 2 px `line`, `rush` when focused, 16 px text so iPhones don't zoom. `type` sets the keyboard: email → `inputMode="email"`, no capitals, no spell check; number → `numeric`; decimal → `decimal` and `type="text"`; date and time → the phone's own picker. `error` wins over the message from `check`. Messages sit in one line under the field with `role="alert"` for errors, `aria-describedby` for hints; the line keeps its height so nothing jumps. `status`: "Checking…" or a green tick with "Free".
- `max` counts letters as people see them (`Intl.Segmenter`, else `Array.from`), shows "12 left" for the last 20%, and refuses more without cutting a paste in half through an emoji.
- `CodeField`: one real input under `length` drawn boxes, `autocomplete="one-time-code"`, digits only, paste of "123 456" works, `onDone` once per full code. An error shakes it once (not with less motion), and the code can be corrected.
- `SearchField`: waits 300 ms, Enter searches at once, never sends the same words twice in a row, `type="search"` with our own clear button. Recent words show as chips while the field is focused and empty, stored with `localStorage` under `reprush_recent/<recent>` for now, five, newest first. A6 moves them to per-account storage: keep the reading and writing in two small functions in `recent.ts`.
- `FileBox`: dashed box, real `<input type="file">` over it, also takes a dropped file. After choosing, the title becomes the file name and "Choose another" shows. Choosing the same file twice fires twice (clear the input's value).

### Rows and cards

`Card Group SectionHead ListRow SwitchRow CheckRow Tick`, from `li`, `h2`, `ibox` and `.card`.

- A row is at least 52 px, title in weight 700, sub in `t-s text-mute`, both up to two lines and then "…". Long names never push `end` off the screen (`min-w-0`).
- A tappable `Card` or `ListRow` is one `<a>` or `<button>`. If `end` holds its own button, the two are neighbours, never one inside the other. Put a full-size tap layer under `end` for that.
- `SwitchRow` and `CheckRow`: the whole row taps, and there is one control for a screen reader, named by the title and described by the sub.
- `marked`: 2 px `rush` border. `divided`: `line` between children. `flush`: no padding. `danger`: `rush-text`.
- `Group` ties its heading to the card with `aria-labelledby`.

### Demo

`demo/controls.tsx`: every component in every state: off, on, disabled, with why, busy (a promise of 2 s), failing (rejects after 1 s), long text, 60-letter and Bangla names, at the limits. First part "Checks" runs `number.ts`'s self-check and prints ok. Order: Button, Switch, List row and Chips first, as in `preview/components.png`.

`tools/checks/kit-controls.mjs`: turns `number.ts` into JavaScript with `typescript` from `frontend/node_modules` and runs its `__selfcheck`. Under a second.

## Edge cases

**39** ruler rule above. **92** the lock in `press.ts`. **95** all rows and tabs at 320 px. **96** heights are minimums, never fixed, where there is text. **97** nothing here is fixed to the screen. **100** roles and keys above. **101** `parseNum`. **35** long names.

## Prove it

```bash
node tools/checks/kit-controls.mjs          # controls ok
bash tools/check.sh quick
node tools/stack.mjs up <your copy>
```

On `/kitchen-sink?only=controls`, at 320 and 390 px, Ink and Chalk:

1. Beside `docs/brand-anime/round-3/preview/components.png`: Button, Switch, List row and Chips match.
2. Double-click the button with the counter: it counts 1. Press, slide off, let go: it counts nothing.
3. The 2 s button shows its spinner after a moment and its width does not change (measure `offsetWidth` before and during).
4. The failing switch goes on, then back off with a message.
5. Hold plus on the Stepper from 20 to its limit 100: it speeds up, stops at 100, and letting go outside the button stops it.
6. Type `82,5` in the Stepper with step 2.5: it shows 82.5. Type `abc`: the old number returns.
7. Keyboard only, from the top: every control can be reached and worked, one Tab stop per group, a focus ring on each.
8. Chrome's accessibility tree: no control without a name. No console errors.
9. Text at 200% (`document.documentElement.style.fontSize = '32px'`): nothing overlaps or is cut, no sideways scroll.
10. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Sheets, toasts, screens, tab bar (A3). Ranks, set rows, people, charts, `useFormat` (A4). The number keypad (B). No existing screen changes.

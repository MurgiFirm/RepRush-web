# Design standard

RepRush looks like a sports manga: near-black ink, warm paper white, one hot red, chunky lettering, and Rep, who teases the lift and never the body. This replaces `docs/design/`. Parts, props and layouts are in [`contracts/kit.md`](contracts/kit.md); all of them run at `/kitchen-sink`. The source of every value here is `docs/brand-anime/round-3/build/kit.js`.

## Colour

| Name | Ink | Chalk | For |
|---|---|---|---|
| `page` | #17151C | #F7F3EA | behind everything |
| `surface` | #221F29 | #FFFFFF | cards, tab bar, sheets |
| `raise` | #2F2B38 | #EDE6D8 | icon boxes, empty bars, input fill |
| `line` | #3D3848 | #D8CFBE | borders, dividers, quiet buttons |
| `fg` | #F7F3EA | #17151C | text |
| `mute` | #B5AEBC | #665E6C | second line of text |
| `rush` | #FF3B5C | same | the one main button, progress |
| `rush-text` | #FF6680 | #C4163A | red words and links |
| `done` / `done-bg` / `done-text` | #2BC48A / #1C3B33 / #2BC48A | same / #D3F2E5 / #0F7A52 | ticked, saved, up |
| `fire` / `fire-bg` | #FF8A1F / #3B2A20 | same / #FFE6CC | streaks and tired muscles only |
| `bubble` / `bubble-text` | #F7F3EA / #17151C | the reverse | Rep talking |

- **Red means go, or you:** the main button, your progress, your row on a board.
- `ink` #17151C and `chalk` #F7F3EA never change. Text on red, fire, green, a tier colour or rays is always `ink`, never white.
- Tier colours: Bronze #C8794A, Silver #B8C2CC, Gold #F2C438, Platinum #3FD6B0, Diamond #8B8CF7, Champion #EE5CC4, Titan #E33B3B, Olympian #96E3FA. They mean a rank and nothing else, and always come with a shape or a word.
- Text on its background is at least 4.5 to 1. `rush-text` is for words, `rush` is for fills. On Titan red, use 18 px or larger.

## Type

Dela Gothic One for titles, numbers that matter and names of ranks. Zen Kaku Gothic New for the rest, at weight 500, 700 or 900.

| `t-d0` | `t-d1` | `t-d2` | `t-d3` | `t-d4` | `t-body` | `t-s` | `t-xs` |
|---|---|---|---|---|---|---|---|
| 64 | 32 | 24 | 18 | 15 | 16 | 14 | 12 |

One `t-d1` or `t-d0` per screen at most. Dela has one weight, so never add bold to it. Sentence case, never capitals. A name that is too long ends in "…"; a number never does, it shortens ("48.2 t"). Bangla, Arabic and emoji fall back to the phone's own font.

## Shape and space

- A card is `surface` with a 2 px `line` border, radius 18, 16 px inside. No shadows and no blur anywhere. No card inside a card.
- Depth is a hard edge: main buttons carry a 5 px darker strip at the bottom and sink 3 px when pressed.
- Spacing is 4, 8, 12, 16, 20, 24. Side margin 20. Inside a card 8 or 12, between blocks 16 or 20.
- Everything you can tap is at least 44 px, even when it looks smaller.
- Radius: 12 small button, 14 icon box, 16 button, 18 card and bubble, 22 big card, 28 sheet.

## Rep, rays and icons

- Rep appears where someone waits, wins, starts or gets stuck. One of her per screen, two when it scrolls; one bubble, two short lines at most. She keeps her chalk outline, or her hair disappears on dark. Never on an error that cost someone data, and never a comment on anyone's body.
- Full poses from 100 px, faces below that, never under 48.
- Rays belong to wins only: a rank, a medal, a level, a streak. Never on an ordinary screen.
- Icons are the kit's 24-grid line icons at stroke 2.4. No emoji in buttons, titles or pushes. Emoji are for what people write themselves and for reactions.

## Motion

The full list of micro-animations is in `MOTION.md`; it was added on the owner's order and wins where the two differ.

| Moment | What moves |
|---|---|
| Press | drops 3 px onto its edge, 80 ms |
| Page | up 10 px and fades in, 220 ms, rows 40 ms apart, first six only |
| Sheet | up from the bottom, 280 ms, follows the finger |
| Plate, medal, tick | pops: spring, stiffness 300, damping 24 |
| Win | rays turn once in 24 s, Rep lands with a squash |
| Rep lifting | 760 ms at the top, about 110 ms between other poses |

Only `transform` and `opacity` move. Nothing loops except rays, Rep lifting and a live timer. With less motion everything simply appears, and nothing is missing. Haptics: light for a tick, medium for a commit, strong for a rank up only.

## Every screen has

One main button, or none. A loading, empty, error and offline state. Ink and Chalk of equal quality. No sideways scroll at 320 px, and nothing cut off with text at 200%. Buttons above the home bar and the keyboard.

## Words

Plain, short, warm. "Workout", "lift", "Spark", "rank", "routine", every time. Buttons say what happens: "Delete leg day", not "OK". Errors say what to do next. No exclamation marks outside a win.

| Yes | No |
|---|---|
| Couldn't load your ranks. Try again | Oops! Something went wrong |
| 14 sets are saved on this phone. They'll send when you're back online | Sync pending |
| Rack taken? These hit the same muscles. | Alternative exercises |

## Never

A hex colour, a pixel text size, a raw duration, a blur or a second copy of a button in a screen file. Old names such as `bg-card`, `text-primary` and `text-sm`. If the kit lacks something, ask squad A.

## Until Phase 4

Old screens keep `globals.css`, `components/ui` and `components/art`. New screens use only the kit. A screen changes over in one piece, never half. Phase 4 removes the old set.

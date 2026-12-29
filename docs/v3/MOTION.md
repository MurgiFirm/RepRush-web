# Motion

Owner, 28 December: **"we need more micro animations ... that makes the ui more smooth as fuck."**
This extends the Motion table in `DESIGN.md`. Web (framer-motion) and the Android app (Reanimated) follow the same list.
The OpenPencil file still decides how things look; this decides how they move.

## Rules

- **Every change answers.** Anything that appears, leaves, moves, fills, counts or gets picked animates the change. Nothing jumps.
- **Never make someone wait.** A tap acts at once; the movement follows. Nothing blocks a second tap. Entrances are done within 400 ms.
- **Springs for things you touch, timing for things that arrive.** Every movement can be interrupted and turns round from where it is.
- Move `transform`, `opacity` and colour. A bar fills with a transform, not a width, on the web.
- Loops only for rays, Rep lifting and a live timer.
- **Less motion** (the phone's setting or ours): things simply appear, and nothing is missing.
- 60 frames on a mid-range phone. In the app, animations run on the UI thread.
- First visit animates; coming back to a screen is quick and short, never a replay of everything.

## Named movements (same numbers on both)

| Name | Numbers | For |
|---|---|---|
| `press` | down 80 ms; back on a spring 500/28 | anything tappable |
| `pop` | spring 300/24, from 0.6 | plate, medal, tick, badge |
| `snap` | spring 420/34 | sliding pill, thumb, toggle knob |
| `enter(i)` | 10 px up + fade, 220 ms, 40 ms apart, first six | page and rows |
| `rise` | 280 ms, cubic-bezier(.32,.72,0,1) | sheets, keypad, bars from below |
| `fill` | 600 ms, ease-out, after 120 ms | progress bars, gauge, chart bars, battery |
| `count` | 600 ms, ease-out | numbers that are the point of a screen |

## Micro-animations, part by part

| Part | What moves |
|---|---|
| Button | drops onto its edge; the edge shrinks; comes back on the spring. Loading keeps the width |
| Card or row you can tap | scales to 0.98 and back |
| Tab bar | the pill slides to the new tab; the icon pops once; light tick |
| Segmented control, chips | the thumb slides; colours cross-fade |
| Switch | knob slides on `snap`, track colour fades |
| Page | `enter(i)`; a tab change also slides 12 px from the side you came from |
| Progress, gauge, charts, battery | `fill` on first sight, spring to the new value later |
| Numbers (LP, Spark, XP, volume, %) | `count`; a live change ticks up and pops once |
| Rank plate | `pop` with a small turn |
| Rep | lands with a squash on a win; elsewhere pops in once, then her bubble from her side |
| Tick a set | check draws and pops, row colour fades in, medium haptic, a short burst |
| Keypad | `rise`; a key squashes; the typed number pops; the focus ring slides to the next cell |
| Add or remove a set or lift | slides in; leaves by sliding out while the rest close the gap |
| Open a lift | height follows, content fades in, the chevron turns |
| Rest timer | header colour fades to Rush; bar rises; the last three seconds tick and pulse |
| Sheet, question | `rise` with the backdrop fading; follows the finger; flings away |
| Toast | up and fade in; down and out |
| Reaction | pops; the icon jumps up once; the count rolls |
| Lists loading | grey shapes where content will be, then cross-fade |
| Pull to refresh | follows the finger, spins only while loading |
| Win screens | rays turn once, numbers count one after another, then the button arrives |

## Proof

A reviewer checks motion by using the screen: every row above that applies to the piece must be there, nothing may stutter, delay a tap or replay on every visit, and less motion must still show everything.

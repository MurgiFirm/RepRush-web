# F-D4: Ranks: League and Stats

**After F-D3.** Frontend only.

**Goal.** Finish the Ranks tab: this week's league with who moves up and down, and the stats that say where the next rank is closest. The last old Ranks panels go.

**Screens:** `league` `/ranks?tab=league`, `analysis` `/ranks?tab=stats`.

## Read first

- `F-D0-answers.md`: "Every Strength screen", `League`, `RankOverview`.
- `docs/brand-anime/round-3/build/screens-b.js` 40–42 (league), 48–49 (stats). Picture: `preview/ranks.png`.
- `components/strength/ranks/` and `(tabs)/ranks/page.tsx` from F-D3.
- `frontend/src/app/(tabs)/ranks/analysis.tsx` 123–176: the week and spread sums are right. Move them, don't invent new ones.
- `docs/v3/contracts/social.md`, the part on ranked tables: a blocked person's row comes with `userId: null` and the name "Private lifter".

## Build

### `components/strength/ranks/league.tsx`

`useLoad('ranks/league', ranksApi.league)`.

- Card: "Iron League" in `t-d2`; under it "Top 5 move up. Bottom 5 drop." from `promoteTop` and `demoteBottom`. `up` null: only the second half. `down` null: only the first. Both 0: "Too few people to move this week." Right: `left(endsAt)` and "left".
- The countdown updates once a minute, and once a second in the last minute. At zero: "Counting up the week…" and `reload()`, again after 30 s, five times at most. Coming back to the app after the end reloads too.
- One card of `BoardRow`s: `place` is `position`, `value` is `weeklyLp` with `num()`, `me` on your row. Before the first row "Moving up" in `done-text` when `promoteTop > 0`; a divider after the last of them; before the last `demoteBottom` a divider and "Dropping" in `mute`.
- A row goes to `/u/<username>`, yours to `/profile`. No username or `userId: null`: not tappable.
- More than 15 rows: the first 5, "…", three above you to three below, "…", the last 5, and a quiet "Show all 30".
- `Say pose="face-grit"`, one line, first that fits:

| When | Words |
|---|---|
| your LP is 0 | "Zero LP so far. One workout fixes that." |
| you are first | "First. Don't look down." |
| the next person up is 30 LP away or less | "11 LP behind Yuki. That's one good set of rows." (over 15 LP: "That's two good sets.") |
| you are in the drop zone | "40 LP gets you out of the drop. Go." (gap to the last safe row, plus 1) |
| otherwise | "Still 2 d 14 h to climb." |

  A masked neighbour is "the next lifter", never a name.
- Alone in the league: only your row, "You're early. More lifters join every week."

### `components/strength/ranks/stats.tsx`

`ranks/me`, the same key as You.

- **Closest rank-ups:** three `LiftRow`s, highest LP share of the way (`next.progress`), `note` "62.5 kg × 12 for Silver I" from `targetWords` → `/ranks/lift/<id>`. Lifts at the top are left out. None: "Every lift is at the top. Show-off."
- **Your spread:** `Donut` of lifts per tier and a list with counts, highest tier first; tiers without lifts are left out. Middle: the number of lifts. Under it "20 ranked lifts".
- **Rank-ups this week:** the count in the heading, `Bars` for seven days starting on `getPrefs().weekStart`, today marked. A day with none draws a 4 px stub. None at all: "None yet. The week's still going."

Nothing ranked: `EmptyState pose="clipboard" title="No numbers yet." body="Rank a few lifts and this fills up."`, "Rank a lift" → `/ranks/calculator`.

### Remove

`(tabs)/ranks/leagues.tsx` and `analysis.tsx`. `types.ts` too, when `grep -rn "ranks/types\|from './types'" frontend/src/app/\(tabs\)/ranks` finds nobody. `components/workout/exercise-progress.tsx` was shown from the old Stats: per-lift history now lives on the lift page and in B's exercise screens. Delete it only if nothing imports it.

## Edge cases

- **51** the server caps zones at a third; five people move 1 up and 1 down, two people none. Equal LP keeps the server's order: never sort again on the phone.
- **52** the countdown. **53** league weeks turn on Monday 00:00 UTC for everyone: `endsAt` is an instant, `left()` handles it.
- **102** "1.3M" LP and 60-letter names on one line. **88–91** eight bone rows. Offline: saved table with "as of <time>" from `Loaded`; the countdown still runs, and at zero offline it says "New week. Connect to see it."
- **100** the zones are read out: "Place 4, moving up".

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

1. `test@reprush.test`, League: 8 people, so 2 up and 2 down. Tap Maya, Back: same place.
2. Edit the answer in DevTools: `endsAt` 20 seconds ahead: it reaches zero and asks again. 30 rows with you in 17th. `userId: null` above you.
3. Stats: compare the three closest with their lift pages. Set the week to start on Sunday in Settings: the bars move.
4. `lb` in Settings: targets are loadable, such as "140 lb × 12".
5. Edge-check 320 px, Chalk, text at 200%.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

"Moved up" and "Down a league" (F-D8). Leaderboards among friends (E). Real league names: sample until the server has them.

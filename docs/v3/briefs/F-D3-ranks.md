# F-D3: Ranks: You, Body and Lifts

**Needs** F-D0, F-D1, the kit and the new shell. Beside F-D2 and F-D5 to F-D7. F-D4 follows it. Frontend only.

**Goal.** Replace the Ranks tab with the new one: your Bodyrank as a big win, your body coloured by rank, and every ranked lift with a page of its own. League and Stats keep their old insides until F-D4.

**Screens:** `ranks` and `placing` `/ranks`, `bodymap` `/ranks?tab=body`, `gallery` `/ranks?tab=lifts`, `liftrank` `/ranks/lift/[id]`, sheets `muscle` and `rankhelp`.

## Read first

- `F-D0-answers.md`: "Every Strength screen", `lib/api/ranks.ts`, `lib/ranks.ts`.
- `docs/brand-anime/round-3/build/screens-b.js` 35–44 and `screens-c.js` 95–97. Pictures: `preview/ranks.png`, `preview/body-map.png`.
- `frontend/src/app/(tabs)/ranks/page.tsx`: what you replace. 29–40 for the old tab names, `GalleryPanel` for how lifts were sorted.
- `backend/src/ranks/ranks.service.ts` 319–347: a muscle's rank comes only from lifts whose **first** primary muscle it is. "Lifts that count" uses the same rule.

## Build

### `(tabs)/ranks/page.tsx`

`Screen title="Ranks"`, `top` is `TopBar action={{ icon: 'help', label: 'How ranks work', onPress }}` and `SegmentedTabs`: You `/ranks`, Body `?tab=body`, League `?tab=league`, Lifts `?tab=lifts`, Stats `?tab=stats`. Tabs replace the address, so Back leaves Ranks instead of walking through tabs. Old names still in links: `rank`→You, `leagues`→`league`, `gallery`→`lifts`, `analysis`→`stats`, and `calc` replaces with `/ranks/calculator`. Anything unknown: You.

Each tab is a file in `components/strength/ranks/`: `you.tsx`, `body.tsx`, `lifts.tsx`. All read `useLoad('ranks/me', () => ranksApi.overview(user))`. League renders the old `./leagues` panel and Stats the old `./analysis` panel for now. `/ranks/calculator` is F-D5; until it is merged, `calc` shows the old `./calculator` panel.

### You

1. **Hero**, `Card hero` in the tier's colour with `ink` text: "Your Bodyrank", `RankPlate size={170}`, the rank in `t-d1`, "Stronger than 52% of lifters", then LP, bar, next rank: "71 LP ▬▬ Gold III". The next rank's name comes from the ladder in `lib/ranks.ts` (I, II, III, next tier I). Olympian: no bar, "Top of the ladder. There's nothing above this." With `drop`: `dropWords` in `t-s` under it.
2. **Rep**, `Say pose="clipboard"`. The weakest ranked muscle, when at least one whole tier under the Bodyrank: "Your calves are holding you back. Someone had to say it." Lower-case label; "are" when it ends in s, else "is"; `Front Delt` and its two brothers read "front delts". Otherwise: "Nothing's lagging. Keep it that way."
3. **Placement lifts**, "7 of 10": ten plates, 54 px, the best first, the rest `ghost`. Line button "Rank another lift" → `/ranks/calculator`. Once 10 are done the card is "Your best lifts" and shows no ghosts.
4. The best three lifts as `LiftRow`s → `/ranks/lift/<id>`. "All lifts" → `?tab=lifts`.

**`placing`**, while `bodyrank.predicted` or fewer than 10 placements, replaces the hero: "Predicted rank", ghost plate 170, "Silver II?", "Rank 6 more lifts and this becomes official." (one left: "Rank one more lift…"). Then the placement card with a red "Rank a lift" → `/ranks/calculator`, and `Say pose="face-wink"`: "No pressure. Some pressure." No lift at all: plate `null`, "No rank yet", "Finish a workout or rank a lift you've already done."

**Something missing** (`needs` not empty): a card above everything, `components/strength/needs-card.tsx` (F-D5 uses it too), icon `user`. Both: "Two things first", "Ranks compare you with people your size. Add your sex and bodyweight." One: "One thing first" and only that. Button "Add them" or "Add it" opens a `Sheet` in the same file, with only what is missing: `OptionList` "Compare me with", Men or Women (`male`, `female`), and the `Ruler` for bodyweight. "Save": `profileApi.update({ sex, weightKg })`, then `queueBodyWeight(kg, localDay())` when a weight was given, `refresh()` from `useAuth`, reload the ranks, toast "Done. Here are your ranks." All plates are "?" until then. "Average of both" is not offered here: today's server drops it without a word (report it).

### Body

- `BodyFit side="both" height={296}` with each muscle's tier, `onPick` opens the muscle, `describe` its rank. Under it the eight tiers: a dot and the name.
- "Weakest first": a card of `LiftRow`s, name, plate, LP. Ranked muscles from the lowest `rankValue`, then the untrained ones with `note="Not trained yet"`. Five shown, then a quiet "Show all 21" and "Show fewer".
- Tapping a row or a muscle opens `muscle`.

**`muscle` sheet**, `components/strength/muscle-sheet.tsx`. `art`: one figure at 300 px with only this muscle coloured, from the side in `MUSCLES[].view` (`both` means back). Title: the muscle. Plate 84, "Bronze I, 22 LP", `Progress` in the tier. With `decay` above 0: "Slipping. 34 days without it." "Lifts that count": your ranked lifts for it, best first, with the best set through `useFormat().set`, plate, each → its lift page; then up to two catalogue lifts not ranked yet (`useLifts` from F-B1, or `useCatalog` in `components/workout/exercise-picker.tsx` until it is merged), compound before isolation, beginner first, "Not ranked yet", ghost plate, not tappable. None ranked: "Nothing here yet. One set changes that." `Say pose="face-wink"`: "Two good sets a week does it." Foot: "Train calves" → `/workout?focus=<muscleId>`. Close → the Body tab as it was.

### Lifts

`ChipRow`: "Best first", "Newest" (`lastTrainedAt`), "Muscle" (grouped under `SectionHead`s in `MUSCLE_GROUPS` order). The choice stays while the app is open. Two columns; one below 340 px. Card in the tier's colour, `ink` text: rank and LP, plate 84, name on two lines at most, two dark boxes with weight and reps, bar → `/ranks/lift/<id>`. Bodyweight lifts have one box, "8 reps". Many lifts: `MoreRows`, 20 at a time.
Empty: `EmptyState pose="lift-1" title="Nothing ranked yet." body="Finish a workout, or rank a lift you've done before."`, "Rank a lift" → `/ranks/calculator`.

### `(tabs)/ranks/lift/[id]/page.tsx`

`BackBar title=<lift> parent="/ranks?tab=lifts"`, `useLoad('ranks/lift/' + id, …)`.

- Hero in the tier's colour: plate 150, rank, "Stronger than 58% of lifters", LP bar.
- `ListRow` "Best set", its day, "110 kg × 3". The best is the highest `e1rm` in `history`; on a tie, the first.
- `RankToBeat label="Do this for Gold III" target={targetWords(…)}`. `top`: "Top of the ladder. Only you can beat this now." `reps` of 12: "Ranks count up to 12 reps. Go heavier to climb." under it.
- "Estimated max" and the value, `Line` with the best `e1rm` of each day, at most 60 points. One day only: no line, "One more workout and there's a line here."
- With `drop`: `dropWords`.
- Foot: "Train it" → `/workout?lift=<id>`.

Never ranked (`unranked`): plate `null`, "No rank yet", "Do one set of 1 to 12 reps and it gets one." `needs` not empty: the card from You. An id the server doesn't know (404): `EmptyState pose="face-shock" title="No such lift." body="It may have been renamed."`, "See your lifts" → `?tab=lifts`.

### `rankhelp` sheet, `components/strength/rank-help.tsx`

"How ranks work". `Say pose="clipboard"`: "Four things. Then you can argue with your friends." Four numbered cards: "We compare you fairly", "Your best set against your bodyweight, sex and age." / "Every lift gets a rank", "Three divisions a tier. I is the start, III is the top." / "Lifts make muscles, muscles make you", "Your Bodyrank is all of them together." / "Ranks fade", "Skip a muscle for 30 days and it starts to slip." Eight plates. "Makes sense" closes it, on whatever tab you were.

**Delete** from the old page all that is now unused. Keep `types.ts`, `leagues.tsx`, `analysis.tsx`, `calculator.tsx`: F-D4 and F-D5 remove them.

## Edge cases

- **45** the missing card and "?" plates. **46** needs the server. **48** the 12-rep line. **49** `dropWords`. **50** Olympian, Titan and unranked each checked by hand with an edited answer.
- **21** a lift missing from the catalogue still shows by the name the answer carries.
- **35, 102** long lift names: two lines and "…". **101** pounds from `loads.lb`.
- **88–91** bones for the hero, or the figure's box. Offline: saved ranks, and Train it still works.
- **93** Back from a lift returns to the same place in the list. **98** tier colours carry `ink` text in both themes; Titan red only behind 18 px and up.

## Prove it

```bash
bash tools/check.sh quick && node tools/stack.mjs up d
```

1. `test@reprush.test`: `/ranks`, each tab, back out with one Back. `/ranks?tab=gallery`, `?tab=calc` and `?tab=nonsense` land as written above.
2. Body: tap the chest, then the last row of "Show all 21". Right muscle, right lifts. Close: same scroll place. Tab and Enter do the same.
3. Lifts: three orders. Open one, compare its best set with the old app on `main`.
4. Edit the `/api/ranks/me` answer in DevTools: 4 placements; no sex on the account; Olympian. Each looks as written.
5. 320 px and text at 200%: nothing cut off, no sideways scroll.

Then `down d` and `bash tools/check.sh`.

## Not in this piece

League and Stats (F-D4), calculator (F-D5), "a rank is slipping" (F-D8). `focus` and `lift` in the builder: squad B; until then the builder just opens.

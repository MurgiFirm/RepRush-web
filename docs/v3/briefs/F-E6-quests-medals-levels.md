# F-E6: calendar, quests, medals, levels

**Needs:** F-E5 (routes), F-E2 (`QuestCard`, `RewardMoment`), F-E0, A1 to A4, P1-A6 (`usePrefs`, for the week start). **Beside:** F-E3, F-E4, F-E7 to F-E10.

**Goal.** Everything that says "you showed up": days, quests, medals and levels, with every reward claimable where you see it.

**Screens:** `calendar` `quests` `claimed` `medals` `medal` `levels`.

## Read first

`contracts/social-screens.md`: `rewardsApi`. `lib/history-stats.ts`, `lib/medal-words.ts` (F-E0). Design: `screens-b.js` 62 (`quest`), 70–74; `screens-c.js` 133, 134; `preview/profile.png`. Old code: `profile/quests.tsx`, `components/layout/streak-sheet.tsx`. What pays what: `backend/src/gamification/rules.ts` 90–186, `backend/src/profile/xp.ts`.

All four pages: `BackBar`, parent `/profile`, under `app/(tabs)/profile/`.

## `calendar`, `/profile/calendar`

- Title is the month, "December", with the year when it isn't this one. `end`: nothing. Card: Rep `fire` 112 (`sad` at 0), the streak in `t-d0`, "day streak", "2 freezes saved" ("1 freeze saved", "No freezes saved. 7 days in a row earns one.").
- Above the grid a row with `IconButton` `back` "November", the month, `next` "January", off beyond this month and before my first workout. `?month=2026-11`, `replace`. Swiping sideways does the same.
- Grid from `monthOf`, week start from the preferences. Trained: `fire` with `ink` number. Today: 3 px `rush` ring. Others `raise`. A trained day opens its workout `/profile/history/<id>`; two that day: a small `Sheet` with both. Names: "19 December, trained, Leg day".
- Tiles for the month: Workouts, Time, Best streak.
- Days saved by a freeze can't be shown yet: the server doesn't say which. Don't guess.

## `quests`, `/profile/quests`

- Rep `clipboard` 116 with "Homework. The fun kind, with money." When all is claimed: `sleep`, "Nothing left. Suspicious."
- `SectionHead` "Today", "9 h left"; "This week", "6 days left": `left()` to the server's `dailyEndsAt` and `weeklyEndsAt`, ticking each minute. At zero it loads again (case 52).
- `QuestCard`s, claimable first, then open, then done. Icons by `metric`: workouts and streak `Flame`, sets `dumbbell`, volume `scale`, minutes `timer`, records `trophy`, rankUps `plate`, muscles `user`. Titles from our own list, by `id`, because the server's say "Log 12 working sets": train "Finish a workout" · sets "Do 12 sets" · volume "Lift 5,000 kg" · minutes "Train for 30 minutes" · muscles "Hit 3 muscles" · rankup "Rank up once" · sessions "Finish 3 workouts" · records "Set 3 records" · streak "Reach a 3-day streak" · spread "Hit 8 muscles". An unknown id shows the server's label. Volume in the person's unit, "2.1 t of 5 t".
- "Friends": the three invite quests as one `ListRow`, "Bring friends", "Up to 200 Spark" → `/friends?tab=invites`.
- Claim → `claimed`. "Nice" → here, "Spend it" → `/profile/store`.

## `medals`, `/profile/medals`

- "On your profile": three slots of 116. A filled one opens its details; an empty one is dashed with a plus and scrolls to the first medal I have, toast "Pick a medal to show."
- A `Card` per family, in the server's order: "Workouts", "Total weight", "Levels", "On fire", "Quests"; on the right "56 of 150" (`volume` through `useFormat`, all five done: "All done"); five `Medal`s 56, colours from `materials`, greyed when not earned. The whole card is tappable in the design; here **each medal** is, 44 px at least, and the card's head opens the newest one.

## `medal`, a `Sheet`

`?m=volume:1` in the address, so a shared link and Back work. `Medal` 230, the name in `t-d1`, the sentence, "You have it" or how far: "Next: 500 t", `Progress`. No "8% of lifters have it" and no "Earned today": nothing knows that yet.

- Have it: `foot` "Show it on my profile". Free slot: done, toast "On your profile". Full: the sheet shows my three, "Which one makes room?", tap one to swap. Already shown: "Take it off my profile" `line`. → `medals`.
- "Share it" `line` → `/share/medal/<id>` when squad B's page takes medals; until then share the text "I just got Heavy Metal on RepRush." with my profile link.
- Not yet: no buttons but "Close"; "36 t to go."

Old `/achievements` had 18 of its own. `app/achievements/page.tsx` becomes a redirect to `/profile/medals`, in this piece; the medals replace them.

## `levels`, `/profile/levels`

- Title "Level 11". The number in 96 px `rush-text`, `Progress`, "2,593 XP to level 12". `Say` `flex` "XP never goes down. Unlike your excuses."
- **"Yours to claim"**: every reached level not claimed yet, newest first, "Level 8", `Money 400`, "Claim" → `claimed`. More than three: also "Claim all 7", which claims them one after the other and shows one Moment with the sum; if one fails it stops and shows what was paid. The design leaves this out, but the server only pays a level when it is claimed.
- "Coming up": the next three, "Level 12", 50 × level in Spark. Level 13 also says "Unlocks Night Gym in the store".
- "How you earn it": Finish a workout 200 XP · Every minute 1 · Set a record 10 · Every streak day 4 · Weekly quest 300 to 500.

## States

Bones in the final layout. Errors: "your streak", "your quests", "your medals", "your level". Day one: an empty month with "Your first workout goes here."; medals all grey, with the real "0 of 1" on the right; level 1 at 0.

## Edge cases

**20** claimed rewards stay after deleting a workout: nothing here takes one back. **52** the countdown. **54, 60** one day per date. **77** claims. **92** double taps. **98** `ink` on `fire`. **101, 102** units, long streaks. **100** the calendar is a table with day names.

## Prove it

1. Quests, levels, invites: claim one of each; the top bar follows; a second tap pays nothing. Compare Spark before and after with `GET /gamification/me`.
2. "Claim all" on a person with 7 open levels: the sum is right, one Moment.
3. February 2027 with a Monday and a Sunday start; a month with 6 weeks; January back to December changes the year.
4. Show a fourth medal: it asks. Reload: the three are there, and on `/u/rushtester`.
5. `/achievements` lands on medals. Pounds: no "kg" or "t" on any of the four.
6. Robot: `--only calendar,quests,claimed,medals,medal,levels`. `bash tools/check.sh`.

## Not in this piece

The Win screens after a workout (B). Welcome and first-week quests (D). Frozen days (server).

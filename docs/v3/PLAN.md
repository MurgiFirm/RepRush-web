# RepRush: the full build plan

Written 28 December 2026. Goal: turn the 199-screen design into the real app, feature-complete and consistent, built and proven on this computer before anything goes online.

Companion files: [SCREENS.md](SCREENS.md) has every screen and every button. [EDGE-CASES.md](EDGE-CASES.md) has 104 numbered cases, each one a test.

## 1. Where things stand (checked today)

- The app already works: 27,000 lines of frontend, 14,500 of backend. Both build. It runs locally with seeded accounts, 250 workouts and working feeds. **This is a rebuild of the face and the gaps, not a restart.**
- Of 199 screens, the backend is ready for 122, needs a change for 33, needs building for 7, and 37 need none.
- The live site and the dev site are both offline: Cloudflare cannot reach the Raspberry Pi (error 1033). This plan does not depend on it.
- Pushing to `main` deploys to real users. The `v2` branch the docs describe no longer exists.
- About 1,500 changed lines of an earlier "liquid glass" redesign, plus new files, sit uncommitted in this folder. The new design replaces its look, but its test data, haptics and motion code are worth keeping.
- `.gitignore` skips every folder named `build/`, so the design source has never been trackable. Fixed in Phase 0.

## 2. Rules that never bend

1. **Local first.** No push, no deploy, no change to the Pi, Cloudflare, Clerk or email until the owner says so at the end of Phase 5.
2. **`main` and the current folder are not touched.** Work happens in separate folders on a local branch, `v3`.
3. **No workout is ever lost.** All workout writes go through the offline queue. Database changes only add; nothing is renamed or dropped.
4. **One look.** Only shared parts and design tokens. No raw colours, one-off sizes or private copies of a button.
5. **Nothing dead.** No button without a result, no switch that nothing reads, no "coming soon".
6. **Rep teases the lift, never the body.** She is stylish, clearly adult and never sexualised. Safety tools ship at launch, not later.
7. Repo rules in `AGENTS.md` and `docs/ENGINEERING.md` still apply. Commits carry no AI credit, as the owner asked. `docs/design/DESIGN.md` is replaced by the new design standard in Phase 1.

## 3. The team

One director and five squads. Each squad owns whole features, screen to database, so squads rarely wait for each other.

| Squad | Owns | Screens | Backend it alone may edit |
|---|---|---|---|
| **A Core** | Design system, app shell, offline and update screens, settings, account, admin | 36 | admin, users, mail, push, feedback, auth guards, new `import` and `export` |
| **B Train** | Builder, live workout, keypad, rest, finish, Win screens, routines, programs | 43 | workouts, exercises, routines |
| **C Start** | Welcome, sign up, log in, reset, setup, tour | 40 | auth, onboarding |
| **D Strength** | Home, ranks, body map, leagues, goals, health | 37 | ranks, home, goals, body-weight, supplements, creatine |
| **E Social** | Feed, friends, safety, notifications, profile, store, medals, history | 43 | social, gamification, leaderboard, profile, new `notifications` |

### Who does what

| Role | Model | Job |
|---|---|---|
| Director | Opus | Splits work, settles disputes, owns shared files, merges, runs the "one app" check |
| Engineer, one per squad | Opus | Reads the design and code, writes the brief, decides hard cases, advises the coder |
| Coder, one per squad | Sonnet | Writes the code and its checks from the brief |
| Reviewer, one per squad | Opus | Fresh eyes. Uses the running app, tries to break it, sends back a list |
| Runner, shared | Haiku | Finds files, runs builds, takes screenshots, clicks through screens, compares text, updates the board |

Haiku never decides whether something is good enough. It reports; Opus judges.

### How one piece of work moves

```
Engineer writes brief → Coder builds → Runner builds + clicks + screenshots
      ↑                                             ↓
      └──── only if the brief was wrong ──── Reviewer tries to break it
                                                    ↓
                              fix list → Coder (at most 2 rounds) → Director merges
```

- Two failed rounds means the brief is the problem. The Engineer rewrites it, or the Director splits it.
- The reviewer never sees the coder's reasoning, only the brief, the change and the running app.
- While a coder builds one piece, the engineer writes the next brief. No one in a squad sits idle.

### How five squads avoid clashing

- Each squad has its own folder, branch, ports and database: A on 4110/4111, B on 4120/4121, and so on to E on 4150/4151.
- **Contracts before code.** Shared shapes (API answers, props, preference names) are written into `docs/v3/contracts/` and agreed by both engineers first. The user of an endpoint works against sample data until the real one lands.
- **Shared files have one editor, the Director:** tokens, global CSS, database entities, app module, offline queue core, package files. A squad asks for a change in one paragraph.
- Two big shared files, `lib/api.ts` and `lib/offline.ts`, are split by feature in Phase 0, so squads stop meeting in them.
- Merges go one at a time into `v3`. After each: both builds, the self-checks and a click-through of the main path. A red merge is backed out, not patched on top.
- `docs/v3/BOARD.md` shows each piece: waiting, brief, building, review, merged. All agents read it, only the Director writes it.
- This computer has 12 threads and about 15 GB of memory free, so at most two full builds run at once. Squads use quick type checks in between. Five working copies need roughly 5 GB of disk; 29 GB is free.

## 4. Decisions taken

These settle clashes between the design, past instructions and what the app can really do. Each stands unless you change it.

1. **The new anime design replaces liquid glass everywhere.** The glass work is saved on its own local branch, not deleted.
2. **The branch is called `v3`** and stays on this computer.
3. **Sign up comes right after the four slides, before the questions,** and "Get your first rank" leaves setup. The owner asked for both in August; the design had drifted back. First rank becomes an optional card on the Ranks tab.
4. **Google and Facebook both stay** as sign-in buttons. The design only drew Google.
5. **Themes: Ink and Chalk are free, plus a small new set in the store.** The 30-odd old themes are not redrawn. Whoever bought one gets the Spark back.
6. **Equipment is 8 types, not 97.** The workout builder can only use 8, so the longer list would be make-believe.
7. **No photos on workout posts at launch.** They need storage and moderation. Profile photos stay.
8. **No country leaderboard.** The app does not know where people are.
9. **"Training now" is friends only** and can be turned off.
10. **Reset uses a 6-digit code,** because that is what the sign-in service sends.
11. **Minimum age is 13** until someone checks the law where it launches.
12. **Stack stays** as it is: Next 14, NestJS, SQLite. No rewrite.
13. **Written how-tos and photos ship; 3D exercise models do not.** They can follow later.

## 5. How everything behaves

These apply to all 199 screens, so no brief repeats them.

| Control | Always |
|---|---|
| Main button | One red one per screen. Drops 3 px when pressed, fires on release, sliding off cancels. Shows a spinner in place after 300 ms and keeps its width. Runs once |
| Destructive button | Never the default choice, never next to where a thumb rests. Names the thing: "Delete leg day", not "OK" |
| Back arrow | Goes to the parent screen, not to wherever the browser last was |
| Sheet | Drags down to close, closes on back, Esc and outside tap, unless there is unsaved typing. Focus returns to what opened it |
| Switch | Changes at once, saves in the background, flips back with a reason if saving fails |
| Option card, chip | Whole card is tappable. One tap selects. Setup does not jump ahead by itself |
| Stepper | Tap for one, hold to speed up, tap the number to type it. Stops at sane limits |
| Text field | Label stays visible. Checked on leaving, not on every letter. The error says how to fix it. Right phone keyboard |
| Search | Waits 300 ms, has a clear button, remembers the last 5 |
| List | Loads 20 at a time, keeps its place when you come back |
| Tab bar | Tapping the current tab scrolls up; again returns to the tab's first page. Each tab remembers where it was |
| Swipe action | Always has a visible twin, because not everyone can swipe |
| Undo | Offered for 5 s for small removals. A question is asked only when it cannot be undone |
| Message pop-up | One at a time, 4 s, above the tab bar, never the only sign that something failed |

Tap targets are at least 44 px. Haptics: light for a tick, medium for a commit, strong only for a rank up. Sound is off in the feed, on in the workout, and follows the settings.

**Feeling like one app.** The same thing looks the same everywhere: one set row, one lift row, one rank plate, one person row, one number format, one date style ("Today", "Thursday", "19 December"). Words match too: it is always "workout", "lift", "Spark", "rank" and "routine". Rep speaks in at most one bubble per screen and never on errors that cost someone data.

## 6. What the design still lacks

These 24 are missing from the 199 and get drawn in the same style before their squad reaches them.

| Squad | To draw |
|---|---|
| A | Terms. Privacy. Help answer and nothing found. Matching lifts during import. Import result and undo. "Unsaved changes" question. What's new. Tablet and desktop layout. Admin message to everyone |
| B | Set options: warm-up, effort, delete. Workout recovered. Open on another device. "Still going?" after a long gap |
| C | Verify your email code. Too young. Email already used |
| D | Missing sex or bodyweight before ranking |
| E | Block someone. Report someone or something. Blocked people. Private profile. Public profile and shared routine when signed out. Edit a past workout. Comment options |

## 7. The phases

Each phase ends with something you can open and use on this computer.

### Phase 0: Safe ground (Director and Haiku)
- Save the glass work to a local branch, `wip/liquid-glass`. Start `v3` from `main` and carry over test data, dev login, haptics and motion.
- Make the design source trackable. Set up five working folders with their own ports and seeded databases.
- Split `api.ts` and `offline.ts` by feature with no change in behaviour.
- Write the click-through robot. It uses the Chrome already here, logs in, taps every control listed in SCREENS.md, takes pictures in dark and light at 320, 390 and 430 px, and reports dead taps, errors and sideways scroll.
- **Done when** the current app passes both builds from `v3` and the robot can walk it.

### Phase 1: The kit, and the plumbing (all five at once)
- **A** builds tokens, fonts, buttons, sheets, fields, rows, tab bar, top bar, skeletons, the logo and Rep's sprites, and a page showing them all.
- **B** builds the saved working copy of a live workout and editing past sets (RR-001, RR-003).
- **C** builds sign-up-first and setup saved step by step.
- **D** builds the anatomy body map part, the single bodyweight path, time zones, the blended standard and typed goals (RR-004, RR-005).
- **E** builds block, report, privacy, tags and notifications.
- The engineers draw the 24 missing screens and write Phase 2 briefs.
- **Done when** the kit page matches the design side by side, and every new endpoint has its self-check.

### Phase 2: The main path
- A: shell, settings, offline. B: builder, workout, keypad, rest, finish. C: welcome to first Home. D: Home, Ranks, body map. E: feed, friends, profile.
- **Done when** a new person can sign up, do a workout with the network off, finish, see their rank rise and show a friend. **You try it here.**

### Phase 3: Everything else
- All remaining screens, every empty, loading and error state, Win screens, store, goals, leagues, import, admin.
- **Done when** all 199 plus the 24 show as merged on the board.

### Phase 4: Make it one app
- Squads swap: each reviews a different squad's screens as a stranger would.
- The Director reads all screens side by side for spacing, wording, motion and tone.
- All 104 edge cases are run. Then speed, accessibility and security passes.
- Old screens, unused parts and the old design standard are removed.
- **Done when** no serious or medium issue is open, and two full robot runs in a row are clean.

### Phase 5: Your turn, then online
- You use the finished app locally, on this computer and on an Android phone by USB cable. An iPhone needs a small extra step for a secure local address.
- I fix what you find.
- Only then, with your clear yes: bring the Pi back, back up the live database, rehearse the upgrade on a copy of it, put it on the dev address, and later switch the live site with a tested way back.

## 8. When is a screen finished?

All of these, seen by a reviewer in the running app:

- [ ] Matches the design in dark and light, at 320, 390 and 430 px
- [ ] Every button in SCREENS.md does what its line says
- [ ] Loading, empty, error and offline states exist
- [ ] Its edge cases pass, by number
- [ ] Works with keyboard, screen reader, 200% text and less motion
- [ ] Right in pounds as well as kilos
- [ ] Only shared parts and tokens used
- [ ] Words are checked for tone and plain meaning
- [ ] No console errors, no failed requests
- [ ] Data survives a refresh and a lost connection

Limits for the whole app: usable in 3 s on a mid-range phone, taps answer within 100 ms, animation holds 60 frames, Rep's pictures load only when needed.

## 9. Order of merging

`Kit → shell → live workout → Home and Ranks → social → the rest`. Setup can merge at any time after the kit, because nothing depends on it.

The live workout is the riskiest part. It gets the strongest review, and three extra drills: kill the app at ten different moments, a whole workout with no network, and the same workout on two devices.

## 10. What cannot be finished locally

| Thing | Locally | Needs later |
|---|---|---|
| Google and Facebook sign-in | Password login works; the flow is built against a stand-in | A test key from the Clerk dashboard, then one real sign-in |
| Email | Written to the log | One real send |
| Push | Works in Chrome on this computer | A real iPhone and Android check |
| Real history | Seeded data only | A rehearsal on a copy of the live database |
| Terms and Privacy | Drafted | Someone responsible has to approve them |

## 11. Risks

| Risk | What we do |
|---|---|
| Five squads drift into five styles | Shared parts only, one Director reading everything, squads swap in Phase 4 |
| Old users lose data | Only-add database rule, backup, rehearsal on a copy, tested way back |
| Usage limits stop agents mid-task | Small pieces, each committed locally when it passes; the board shows where to resume |
| Reviews loop forever | Two rounds, then the brief changes |
| Tests pass but it feels off | You try it after Phase 2, not only at the end |

## 12. Time

Roughly 6 to 10 hours of agent time across all phases, my estimate. Writing the code is the small part; builds, clicking through screens and review rounds take most of it. Usage limits and your own testing come on top.

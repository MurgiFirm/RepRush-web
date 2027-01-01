# Decisions

Small rulings made while building, newest last. The big ones are in PLAN.md section 4.

| # | Decision | Why |
|---|---|---|
| 1 | Squad copies live in `F:/Work/RepRush-v3/{main,a,b,c,d,e}`; packages are hard-linked from `main` | One install instead of six; saves about 3.6 GB |
| 2 | The design source keeps its folder name, `docs/brand-anime/round-3/build/`, with a `.gitignore` exception | Its scripts use relative paths and keep working |
| 3 | The PWA files `next build` generates are no longer tracked | Every build renamed them, so every squad would clash. The deploy script builds its own |
| 4 | No lint step in the checks | The repo has never had an ESLint config; adding one would flag old code we are replacing |
| 5 | The dev login uses the plain button | Its glass button belongs to the look being replaced |
| 6 | A replayed write gets the first answer back; a failed one gives its key back | A lost reply to "start workout" used to cost the whole workout |
| 7 | Only new accounts get a setup row; no row means never sent to setup | No existing account can be locked into setup |
| 8 | Under 13: after a confirmation the new account is deleted | Sign-up now comes before the age question, so this is how nothing stays stored |
| 9 | Password sign-up is refused while Clerk is on | Otherwise anyone could claim your email before you do |
| 10 | Invites last 14 days; ones already sent never run out | Old links in inboxes keep working |
| 11 | Blocked people vanish from lists; ranked tables show "Private lifter" in their place | A missing place would give the block away |
| 12 | Reporting a person also blocks them | You should not keep seeing someone you just reported |
| 13 | Strangers see the day of a post, never the time | Training times say when a home is empty |
| 14 | League results are stored once a week | Reverses an older ruling: "moved up" cannot be worked out later |
| 15 | A workout keeps the time zone it began in | Flying home never moves old days |
| 16 | The theme choice stays on the phone | It must be known before the first paint |
| 17 | **Owner, 28 December: no backend work until the frontend is complete and its flow is correct** | Changes the order in PLAN.md section 7. Screens run on the backend as it is; anything missing uses sample data from `frontend/src/lib/sample/`, returned by the `lib/api` function |
| 18 | `user` on the phone means whose data it is, and it outlives the login | An expired login must not hide or lose that person's unsent workout |
| 19 | Only a 401 ends a login | A 403 means "not allowed to do this one thing" |
| 20 | Logging out, or a different person logging in, reloads the whole page | The only sure way to leave nothing of the last person in memory |
| 21 | Preferences the server does not know yet stay on this phone, per account | They work now and move to the server when the backend is built |
| 22 | Screen addresses come from SCREENS.md | One place to look them up |
| 23 | `postWorkouts` replaces `autoShare` | One question, "who sees my workouts", instead of two switches that can disagree |
| 24 | Private people are found only by their full username | A partial match would give away that they exist |
| 25 | A Spark refund is paid once per theme, on the next read (server, parked) | No one-off script to run, and it cannot pay twice |
| 26 | Old pages sit in `OldFrame` inside the new shell until they are rewritten | One top bar everywhere while screens are converted one by one |
| 27 | Finish during a rest really finishes the workout | A button must do what it says |
| 28 | Every routine row opens its details | One tap, one meaning |
| 29 | No Time or Distance lifts yet | The server cannot store them, and sample data is never allowed for a set |
| 30 | Changed plans and notes stay on one phone for now | Needs the parked server |
| 31 | One lift picker, Train's (F-B1); Strength uses it | Two would drift apart |
| 32 | Missing sex or bodyweight is asked for in a sheet on Ranks | That is where it is needed |
| 33 | Win and level moments come at least 5 minutes apart; "stay" in a league shows nothing | Celebrations that never stop mean nothing |
| 34 | People you may know show a body map, not a photo | Less exposure of strangers |
| 35 | Leaderboards drop relative, Wilks and progress | They exposed bodyweights |
| 36 | A blocked profile and a missing one look identical | Otherwise the block shows |
| 37 | Editing a past workout sends the new set before deleting the old one | A failure in between leaves an extra set, never a lost one |
| 38 | Level rewards are claimed from a list; 18 old achievements become five medal families | From the design |
| 39 | **Owner, 28 December: strictly follow the OpenPencil design** | `RepRush-v2.fig` is the law. Every screen is held against a picture cut from it; a visible difference fails review |
| 40 | **Owner, 28 December: also an Android app, in React Native, on the Android Studio emulator** | Lives in `mobile/`, built in copy `m`. Web and app share their logic and colours; only the drawing is written twice |
| 41 | The app's look, parts and frame start now; each app screen follows its web screen once that has passed | The flow is settled once, and mistakes are not made twice |
| 42 | One unfinished setup resumes on the same phone only | Frontend-first; the server keeps it later |
| 43 | **Owner, 28 December: many more micro-animations, very smooth** | `MOTION.md` lists them for web and app; reviewers check it |
| 44 | Ticking numbers (rest, set timer) are set in Dela with `tabular-nums` | Zen Kaku has no tabular figures, so a clock in it wobbles |
| 45 | In Chalk the browser bar stays dark until the app has started | A flash of the bar only; the page itself is right from the first frame |
| 46 | Where a brief and the design picture differ on a control (wheel, stepper number, tab pill, locked card, switch when off), the picture wins | Decision 39 |
| 47 | The not-found, error and offline screens draw Rep large with the buttons at the foot (`MessagePage`), not the small `EmptyState` | Decision 46: the design picture wins |
| 48 | A 401 on a phone nobody has ever logged in on no longer jumps to the login page | A stranger must be able to see "Wrong gym.", and `/home` sends them to `/welcome` |
| 49 | The recovery battery is `fire` even when ready, not `done` as F-D2 says | The design picture wins |
| 50 | The old "Workout in progress" bar hides on Home | Home’s first card already says it; the design shows no bar there |
| 51 | "Couldn’t refresh" lines hide while offline | One offline line at the top says it once, not once per card |
| 52 | The comment box is one line, not F-E1’s growing box | The design picture |
| 53 | A post’s top bar uses the first name ("Nia’s workout") | A full name does not fit beside two buttons |
| 54 | "Rank another lift" is the red button, not the line button F-D3 names | Decision 39: the picture shows it red. It is a line button only under the "add your size" card, which has the screen's red one |
| 55 | Empty placement places and a predicted rank draw the grey "?" plate | The design picture |
| 56 | A Titan card is painted a shade lighter than Titan red | Small ink words are not readable on the true red |
| 57 | `/ranks/calculator` shows the old calculator until F-D5 | Every "Rank a lift" button works today |
| 58 | "My history" in the how-to opens the lift's rank page until squad E builds `/profile/lifts/:id` | That page has the history graph today; the other address is empty |
| 59 | The old workout builder still refuses the same lift twice, although F-B1 allows it | The old session keys sets by lift, so two would share them. The new live workout lifts this |
| 60 | The calculator result has no share button yet | The share card is squad B's; a button to an empty page would be worse |
| 61 | "Pick for me" says how recovered you are, not which day it will build | The server picks the muscles, so naming a day could be wrong |
| 62 | Tapping a lift on Train opens "How to do it"; the dots open Swap | The old builder had how-to in its menu, and Swap has no room for it |
| 63 | The old live workout now reads the new tracker settings, and shows an empty workout instead of loading for ever | Both pages must agree until the new live workout lands |
| 64 | Until their pages are drawn: History and Calendar open the old progress page, Rewards the old quests panel, Titles the old inventory | Every door on Profile has to lead somewhere |
| 65 | The gear and "Privacy and safety" open the old settings at `/profile/settings` | `/settings` is not built yet |
| 66 | The Totals card on Profile writes its three figures one size smaller | The design has no Totals card, and three large figures do not fit a phone |
| 67 | A supplement you already keep under the name Creatine stays in your list beside the creatine card; a new one by that name is refused | It is your own record, so it is not hidden |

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

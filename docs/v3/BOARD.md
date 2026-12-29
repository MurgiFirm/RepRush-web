# Board

Only the Director writes this. States: waiting, brief, building, review, merged.

## Phase 0: safe ground

| Piece | Who | State |
|---|---|---|
| Save old work on `wip/liquid-glass` | Director | merged |
| `v3` branch, five squad copies, ports, data | Director | merged |
| Split `lib/api.ts` and `lib/offline.ts` | Coder in `a` | merged |
| Click-through robot | Coder in `b` | building |

**Owner, 28 December: frontend and flow first. Backend pieces are parked.**

## Phase 1: the kit and the plumbing

| Squad | Piece | State |
|---|---|---|
| A | A1 colours, fonts, themes, logo, art | merged |
| A | A2 controls | merged |
| A | A3 sheets, bars, shell | merged |
| A | A4 plates, charts, Rep | merged |
| A | A5 settings, delete, export (server) | parked |
| A | A6 accounts and preferences on the phone | commit 1 merged, commit 2 waiting |
| B | B3 workout rules (pure functions, `lib/workout`) | merged |
| B | B1, B2, B4: sync and past workouts (server) | parked |
| C | C1 sign-in server | parked, unfinished (`parked/c1-sign-in-server`) |
| C | C2 setup server | parked |
| C | C3 landing and return | parked |
| C | C4 auth door and stand-in | parked |
| C | C5 setup on the web | parked |
| D | F-D1 body map | merged |
| D | F-D0 strength data (sample until the server) | merged |
| D | Time zones, bodyweight, goals, moments (server) | parked |
| E | E0 profile split | parked, unreviewed (`parked/e0-profile-split`) |
| E | E1 people and block | parked |
| E | E2 posts and comments | parked |
| E | E3 profiles and boards | parked |
| E | E4 reports and tags | parked |
| E | E5 notifications | parked |
| Director | All new tables and columns, old rows proven intact | merged |
| Director | Replayed writes get their first answer | merged |
| B, C, D, E | Screen briefs (`F-*`) | brief |

## Build order for the screens

1. **Owner, 29 December: one task at a time, no multi-agent runs.** Next: the order below, screens first. Done: A2, A3, A4, F-A0 (with commit 1 of P1-A6), F-A1, F-E0, F-D2, F-E1, F-D3, F-D4, F-B1, F-D5, F-B0, F-B2 (with `usePrefs` from commit 2 of P1-A6; log out and the account watch are still to do), P1-B3, A1, F-D1, F-D0, offline start-up. Waiting: robot (`b`). Old pages are still 24 px (Home) and 53 px (Profile) too wide at 320 px; their rewrites must fix that.
2. After A1: A2, A3, A4 side by side. After F-A0 and P1-B3: F-B0.
3. After the kit and F-A0: F-A1 (the new shell), A6 commit 2, F-E3.
4. After F-A1: F-B1, F-D2, F-D3, F-D7, F-E1, F-E5.
5. Then F-B2, F-B9, F-D4, F-D5, F-D6, F-D8, F-E2, F-E4, F-E7, F-E8, F-E9.
6. Then F-B3, then F-B4, F-B5, F-B6, F-B7, F-B8, F-E6, F-E10.

Squad C's F-C briefs and Core's F-A2 onwards are being written.

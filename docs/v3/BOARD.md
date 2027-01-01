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

## Android app (`mobile/`, merged into `v3`)

**Owner, 29 December: build the app's frontends.** Web work is paused; F-B9 (programs) is half written on `v3-a`.
All 199 designed screens are in the app, converted by `mobile/tools/design.js`, with the design's navigation,
working fields, dials, rulers, age wheel and hold-to-commit, and a live workout. Sample data only, nothing saved.
Checked in the app's browser build; not yet on the emulator (the Device panel needs ffmpeg).
Next: make screens real one by one, main path first (builder and picker change the workout, the finish screens
show its real numbers), then lists and toggles that change what you see.

**1 January: the owner handed the build to Rezwoan.** Start from the pull request for `v3`.

## Build order for the screens

1. **Owner, 29 December: one task at a time, no multi-agent runs.** Next: the order below, screens first. Done: A2, A3, A4, F-A0 (with commit 1 of P1-A6), F-A1, F-E0, F-D2, F-E1, F-D3, F-D4, F-B1, F-D5, F-B0, F-B2 (with `usePrefs` from commit 2 of P1-A6; log out and the account watch are still to do), P1-B3, A1, F-D1, F-D0, offline start-up, F-E5, F-D7. Waiting: robot (`b`). The new Home and Profile fit at 320 px and at 200% text.
2. After A1: A2, A3, A4 side by side. After F-A0 and P1-B3: F-B0.
3. After the kit and F-A0: F-A1 (the new shell), A6 commit 2, F-E3.
4. After F-A1: F-B1, F-D2, F-D3, F-D7, F-E1, F-E5.
5. Then F-B2, F-B9, F-D4, F-D5, F-D6, F-D8, F-E2, F-E4, F-E7, F-E8, F-E9.
6. Then F-B3, then F-B4, F-B5, F-B6, F-B7, F-B8, F-E6, F-E10.

Squad C's F-C briefs and Core's F-A2 onwards are being written.

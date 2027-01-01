# Team handbook

Everything an agent needs that is true for every piece of work. Your brief adds the rest. If they clash, the brief wins on scope and this file wins on safety.

RepRush is a gym app: a PWA (Next 14, Tailwind, framer-motion) on a NestJS + SQLite (sql.js) backend. The build called v3 gives it a new anime face and fills its gaps. `docs/v3/PLAN.md` is the plan, `SCREENS.md` lists every screen and button, `EDGE-CASES.md` holds the numbered cases.

## Frontend first (owner's order, 28 December)

No backend work until the frontend is complete and its flow is correct. Don't edit anything in `backend/`. Screens run on the backend as it is. Where an endpoint or field is missing, the `lib/api` function returns sample data from `frontend/src/lib/sample/<feature>.ts`, so the real call can replace it later without touching a screen. Workout writes still go through `lib/offline`.

## The design is the law

Owner, 28 December: **"strictly follow the design system from openpencil. we make that just for this app."**

- The source is `docs/brand-anime/round-3/RepRush-v2.fig`, open in OpenPencil. Read it, never change it.
- One picture per screen, cut from that file, is in `F:/Work/RepRush-v3/main/tools/design-ref/out/<id>.png` (Chalk: `<id>.light.png`; boards: `_components.png`, `_foundations.png`, `_mascot.png`, `_logo.png`). `index.json` lists them. **Open the picture of your screen before you write a line, and hold your result next to it before you say done.**
- Exact numbers (size, gap, radius, colour) come from the file, not from your eye: `openpencil node <id> docs/brand-anime/round-3/RepRush-v2.fig`, or the `kit.js` and `screens-*.js` it was made from.
- Nothing from the old look on a finished screen: no old button, card, badge, mascot, medal, icon set or colour. If the design has no part for what you need, ask the Director; don't invent one.
- **Motion:** follow `F:/Work/RepRush-v3/main/docs/v3/MOTION.md`. A screen with nothing moving is not finished.
- A visible difference is a **medium** finding or worse. Allowed differences: the PLAN section 4 decisions, SCREENS.md rulings, real data in place of sample words, and growing for long names or large text.

## Never

- Never push, open a pull request, deploy, SSH, or contact any outside service, including Clerk and email.
- Never read or write `F:/Work/RepRush` (the owner's folder), except to read. Work only in your squad's copy under `F:/Work/RepRush-v3/`.
- Never `git stash`, `reset --hard`, `clean` or `checkout` over someone else's changes. Never touch another squad's copy.
- Never `npm install`, and never edit inside `node_modules`: it is hard-linked between all copies. Ask the Director for a package.
- Never rename or drop a database column or table. Additions are nullable columns or new tables.
- Never call `logSet`, `deleteSet`, `startSession` or `completeSession` straight from a component. Every workout write goes through `lib/offline`.
- Never use `docs/brand/`, `.claude/brand-voice-guidelines*.md` or `docs/design/`: rejected or replaced looks.
- Never kill processes by name (`taskkill /IM node.exe`): other projects run here. Use `tools/stack.mjs`.
- No AI credit or co-author line in a commit. The owner's rule.

## Your copy

| Squad | Folder | Branch | Web | API |
|---|---|---|---|---|
| Director | `F:/Work/RepRush-v3/main` | `v3` | 4100 | 4101 |
| A Core | `F:/Work/RepRush-v3/a` | `v3-a` | 4110 | 4111 |
| A, extra coders | `F:/Work/RepRush-v3/a2`, `a3` | `v3-a2`, `v3-a3` | 4160, 4170 | 4161, 4171 |
| B Train | `F:/Work/RepRush-v3/b` | `v3-b` | 4120 | 4121 |
| C Start | `F:/Work/RepRush-v3/c` | `v3-c` | 4130 | 4131 |
| D Strength | `F:/Work/RepRush-v3/d` | `v3-d` | 4140 | 4141 |
| E Social | `F:/Work/RepRush-v3/e` | `v3-e` | 4150 | 4151 |

Each has its own database with sample data. Login `test@reprush.test`, admin `admin@reprush.test`, friends `maya@` `arif@` `nadia@` `tanvir@reprush.test`, all with password `TestRush@2025`.

```bash
node tools/stack.mjs up a          # both servers (dev mode). --build rebuilds the backend first
node tools/stack.mjs down a        # always stop them when you finish: memory is shared by everyone
node tools/stack.mjs reseed a      # fresh sample data
bash tools/check.sh quick          # type checks, use this while you work
bash tools/check.sh                # the full check, once, before you hand over. Stop your web server first
```

Keep commands short. Run parts that don't depend on each other side by side. A check script you write should finish in about a minute. Don't start more than your own two servers and one Chrome.

## Who may edit what

Squad folders: A `admin, users, mail, push, feedback`, auth guards, `import`, `export`. B `workouts, exercises` and routines (in `profile/`, see below). C `auth, onboarding`. D `ranks, home, goals, body-weight, supplements, creatine`. E `social, gamification, leaderboard, profile, notifications`.

**Only the Director edits:** design tokens, `globals.css`, `tailwind.config.ts`, every `*.entity.ts`, `app.module.ts`, `main.ts`, `lib/offline/core.ts`, `lib/api/client.ts`, `lib/api/index.ts`, `lib/offline/index.ts`, package files, `next.config.js`, `docs/v3/BOARD.md`, `DECISIONS.md`. Exception: in Phase 1, squad A builds the tokens and the kit.

Need a change outside your area? Don't make it. Put one paragraph in your report under "Asks".

## Code

- Follow `docs/ENGINEERING.md`: file headers say why, exported symbols state their contract, traps are marked, shortcuts say `ponytail:` with their limit. Short beats long.
- Validate at the server boundary: clamp numbers, allow-list enums, drop unknown keys, check that ids belong to the person asking.
- Every new column, setting or prop has a reader in the same change.
- Non-trivial logic carries one `__selfcheck()` in the same file that asserts the boundary cases. The backend runs it at boot.
- Derive, don't store, unless it cannot be worked out again.
- Smallest change that fully works. No new library, no speculative options.
- Match the file's style. Files end lines the way git gives them; don't reformat what you didn't change.
- Stay inside the brief's file list.

## Words

Always "workout", "lift", "Spark", "rank", "routine". Plain, short, warm. Errors say what happened and what to do. Rep (the mascot) is a clearly adult lifter: she teases the lift, never the body, says at most one thing per screen, and is silent on errors that cost someone data.

## Handing over

Commit in your squad's branch: small, conventional messages (`feat(train): ...`). Then report, in under 250 words:

1. What works now, and how you proved it (command and result, or what you clicked and saw).
2. Edge cases by number: passed, failed, or not testable here and why.
3. What you did not do.
4. Asks for the Director.

Never say something works unless you ran it. A failure reported plainly is a good report.

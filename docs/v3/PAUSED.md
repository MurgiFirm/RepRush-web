# Paused, 28 December (the owner restarted the computer)

Every worker was stopped on purpose, mid-piece. Nothing was thrown away: unfinished files are on disk in each copy. Resume a workflow with `Workflow({scriptPath, resumeFromRunId, args})` using the same args, or start its coder again and tell it to read `git status` first.

| Copy | Piece | Run id | Commits since v3 | Unsaved files |
|---|---|---|---|---|
| a | P1-A1-look | wf_882936a6-536 | 4 | 85 |
| b | robot (agent a52b749db8042f8a0, SendMessage) | - | 0 | 2 |
| c | F-A0-queue-and-accounts | wf_85f06610-1b1 | 1 | 9 |
| d | F-D1-body-map | wf_9d36ee64-839 | 2 | 0 |
| e | F-E0-data | wf_356e15b3-af6 | 0 | 15 |
| a2 | P1-B3-workout-logic | wf_aa188fb0-57b | 2 | 0 |
| a3 | F-D0-answers | wf_af1e25c1-7f0 | 3 | 0 |
| m | Android plan and first screen | wf_dbc60046-e1f | 0 | 0 |

## First things after the restart

1. The owner wants to play with the app on the emulator. Start `emulator-5554`, `node tools/stack.mjs up main --prod`, serve `docs/brand-anime/round-3/prototype.html` on 4199, `adb reverse` 4100, 4101 and 4199, then open them in Chrome with the device tools (`device_open` timed out while the computer was overloaded).
2. `tools/design-ref/build.py` ended with exit 1 after writing 149 pictures: read why, fix, run again.
3. Restart no more than four workers at once: eight filled the CPU and the memory.
4. All screen briefs are written (F-A, F-B, F-C, F-D, F-E). Engineer A's asks are not in BOARD.md yet: `skipWaiting: false` with F-A6, `/terms` `/privacy` `/invite` in PUBLIC_ROUTES, `accountApi` in `lib/api/index.ts`, `<GivenPlans />` on the routines page; from the owner: name, contact, country and backup period for the legal text, and one real export each from Strong, Hevy and FitNotes.

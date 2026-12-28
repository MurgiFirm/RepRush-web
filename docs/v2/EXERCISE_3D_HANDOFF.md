# RepRush exercise tutorials and 3D pilot handoff

## Objective

Resolve [RR-006](ISSUES.md#rr-006--exercise-tutorial-media-is-not-surfaced-in-the-workout-ui) by making exercise instructions accessible while planning or logging a workout. Compare real 3D assets against the user's five-day lifting plan and pilot interactive playback for one exact exercise match. Use the findings to decide whether to expand coverage.

## Starting point

- Read `AGENTS.md`, `docs/ENGINEERING.md` and the relevant v2 notes. The local checkout was on `main`. No local or origin branch named `v2` was present when checked. Confirm the intended v2 base before starting app changes. Keep the comparison local and reviewable.
- The catalog detail endpoint supplies instructions and still images. Start with `frontend/src/lib/api.ts` (`catalogExercise`), `frontend/src/components/workout/exercise-picker.tsx`, and `backend/src/exercises/exercises.controller.ts`. The workout's existing “How To” is logging guidance. Trace the current session view and data flow on the implementation branch.
- The earlier comparison ran at `http://127.0.0.1:8765` from `%TEMP%\RepRush-Exercise-Asset-Preview`. That folder is now missing. The earlier check validated HTTP responses and embedded animation counts. Browser rendering was unverified.
- The [3DR1 Kaggle notebook](https://www.kaggle.com/code/sowhatttt/3dr1-pilot/edit) returned 404 outside the signed-in session. If the notebook or its outputs are supplied, inspect the exported `.ipynb`, its input and model terms, and the actual output files. Check whether the output includes a rig, movement animation and equipment, or only static geometry. Keep Kaggle optional for the first milestone.

## Phase 1 — Compare the assets locally

1. Recreate the disposable viewer outside the repo and bind it to loopback. Use the three upstream sources below. Read asset notices for the exact files selected. Confirm one sample renders and animates in the browser for each source. Expose play/pause, speed and orbit, and report runtime failures per source.
2. Match samples against the user's actual routine using catalog IDs and the equipment variant. Include push-up, barbell bench press, barbell back squat, deadlift, lateral raise, and representative machine/cable exercises such as hack squat and lat pulldown. Record exact matches, variants, missing entries, asset sizes and reuse terms. A bodyweight squat is a different catalog movement from a barbell back squat.
3. Pick the best exact match for the first pilot, such as push-up if the available clip passes review. Check movement and visible equipment from front and side views before treating it as instructional.

| Source | Previously inspected locally |
| --- | --- |
| [OpenGym3D](https://github.com/AssiamahS/opengym3d) | The cloned repo contained `dist/opengym3d-exercise-pack-v1.zip` with 24 animated GLBs. Check provenance and reuse terms per asset, especially for motion from other sources. |
| [Kimorel](https://github.com/alcazardaas/kimorel) | The checkout contained 60 animated GLBs under `assets/exercises/`, including dumbbell and floor exercises. Upstream describes the assets as previews needing human review. |
| [Desk Break](https://github.com/shlomorsh/desk-break) | `library/exercises.glb` contained 435 clips in one ~9.8 MB file, primarily mobility and desk exercises. Compare its style and coverage. |

**First milestone:** A working local preview for all three sources, a short coverage matrix, and one named candidate with documented provenance and a form review. If every candidate fails, record the gap and proceed with the text and still-image tutorial.

## Phase 2 — Pilot the tutorial in RepRush v2

1. Add an exercise-specific tutorial entry to the picker and active workout. Read existing instructions and images by catalog ID. Keep the same tutorial usable for exercises with partial details and use cached details when offline.
2. Add one cleared GLB as optional media keyed to the exact catalog ID. Load the viewer and file only when opened. Give playback explicit controls and keep the still image and instructions available when WebGL, the download, or the asset fails. Record asset source, license and any required attribution.
3. Keep the session mounted when opening and closing the tutorial. Verify draft fields, logged sets, focus and rest timer survive the round trip. Preserve the offline outbox write path.
4. Check a narrow phone viewport, keyboard close and focus return, missing media, slow loading, and a repeat visit with no connection. Run both repo builds before committing implementation. Record coverage and review results under RR-006.

Stop after the single exercise works locally and the user can review it. Expand the library after reviewing the pilot and the coverage gaps.

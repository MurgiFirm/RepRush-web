# RepRush v2 — Known Issues

This file tracks user-reported defects found during read-only code review, so follow-up work has one place to start. The items below describe the current code and proposed fixes; none of the fixes have been implemented here.

**Review scope:** static source review on 2026-11-17. Runtime reproduction and verification are still needed. “Open” means the issue or usability gap remains to be addressed, not that every reported symptom was reproduced.

## Open issues

### RR-001 — An interrupted workout does not restore all in-progress state

- **Status:** Open
- **Priority:** High — workout data and continuity
- **Reported:** User says closing the app or leaving the session can lose the workout and prevent resuming.
- **Finding:** Completed set entries are queued and materialized from the local cache/outbox, so the code is designed to preserve sets after the user marks them complete. However, keypad drafts live only in `SessionPage` React state, and several in-session plan edits (add/remove/swap exercise or reshape set rows) update only React state. Reopening hydrates the original cached/server plan, not those later edits. Offline-started sessions also rely on the local active-session marker until their queued start reaches the server.
- **Relevant code:** `frontend/src/app/workout/session/[id]/page.tsx` (`drafts`, `hydrate`, `reshape`, `swapExercise`, `addExercise`); `frontend/src/lib/offline.ts` (`queueStartSession`, `materializeSets`); `frontend/src/lib/active-session.ts`.
- **Proposed fix:** Persist a versioned per-session working snapshot whenever the plan or a keypad draft changes, and restore it before rendering. Keep committed sets reconciled with the existing outbox rather than duplicating their source of truth. On app startup, recover both server-side unfinished sessions and local queued temporary sessions; clear the resume record only on explicit discard or successful completion.
- **Verification needed:** Close/reopen after a committed set, while a keypad draft is open, after changing the plan, and while fully offline; verify each resumes the same session and does not duplicate or lose queued sets.

### RR-002 — Resume overlay can cover the bottom of tab content

- **Status:** Open
- **Priority:** Medium — access and navigation
- **Reported:** User says bottom buttons/content can be obscured when the “Workout in progress” overlay appears.
- **Finding:** The tab shell reserves `72px` at its bottom. The resume button is fixed above the fixed tab bar, adding another roughly `56–64px` of covered area (plus device safe-area spacing). The page can therefore reach its scroll limit while final content still sits under the overlay.
- **Relevant code:** `frontend/src/app/(tabs)/layout.tsx` (72px bottom padding); `frontend/src/components/workout/active-session-bar.tsx` (fixed resume button); `frontend/src/components/layout/tab-bar.tsx` (fixed bottom navigation).
- **Proposed fix:** Increase the scrollable bottom inset while a session is active by the resume button’s measured height, in addition to the tab bar and safe-area inset. Prefer a shared active-session state or layout attribute so the extra space is present exactly when the overlay is visible. Confirm the last control can be scrolled fully above both fixed elements on notched and non-notched mobile screens.
- **Verification needed:** Test short and long pages, browser and installed PWA, with/without safe-area insets, and ensure the last button can be seen and tapped at maximum scroll.

### RR-003 — Workout history is hidden from the current tab navigation; past sessions have no edit/delete flow

- **Status:** Open
- **Priority:** Medium — discoverability and correction of records
- **Reported:** User could not find a UI for viewing or changing past workouts.
- **Finding:** `frontend/src/app/progress/page.tsx` implements completed-session history: filters by workout type, expands a row to show exercise totals and notes, and links to a read-only summary. Its `ProgressLayout` uses the older `AppShell`; the current v2 `TabBar` has no Progress tab or link, so the screen is not discoverable from the current five-tab shell (direct `/progress` route exists). The history UI has no edit or delete controls. Workout APIs include whole-session deletion and set deletion, but the history screen does not call them; no past-set update endpoint was found.
- **Relevant code:** `frontend/src/app/progress/page.tsx`; `frontend/src/app/progress/layout.tsx`; `frontend/src/components/layout/tab-bar.tsx`; `frontend/src/lib/api.ts` (`getSessionHistory`, `resetSession`, `deleteSet`).
- **Proposed fix:** Add a clear History entry to the current v2 navigation. Provide a session detail/editor that loads the exact session’s sets, supports correcting or removing a set, and has a deliberate delete-session confirmation. Implement safe server-side update/delete semantics and ensure rank, PR, medal, quest, and level calculations are recomputed from the edited source data. Do not expose the existing destructive `resetSession` behavior as an unconfirmed history action.
- **Verification needed:** From the current tab shell, reach history, open a past workout, edit a set, delete a set, delete a full session, and verify derived ranks/PRs/gamification and list totals reflect each change.

### RR-004 — Rank targets can look like missed weight goals, and the displayed target can stay stale during a workout

- **Status:** Open
- **Priority:** High — rank feedback correctness and clarity
- **Reported:** User says exceeding the displayed weight sometimes does not count, asks whether targets are estimated 1RM, whether lighter weight with more reps counts, and why target weights can be unliftable fractions.
- **Finding:** The rank ladder scores a **set’s estimated one-rep max**, not the weight alone. `backend/src/ranks/e1rm.ts` uses the Epley estimate `weight × (1 + min(reps, 12) / 30)`. `RanksService.score` adjusts effective load for bodyweight exercises, normalizes the estimate by the user’s bodyweight, applies age adjustment, and maps that ratio to an exercise/sex standard percentile and rank division. `nextRankTarget` converts the next percentile boundary back to a weight/reps pair using the user’s current best-rep count (clamped to 1–12) and rounds the metric load upward to the next 2.5kg. Thus, more weight at fewer reps can still fall short; a lighter set with more reps can count if its capped Epley estimate crosses the boundary. Above 12 reps, additional reps do not improve this rank score.
- **Finding — stale display:** The workout page fetches rank details for each exercise once and skips subsequent fetches after that exercise has rank info. Logging a stronger set does not trigger a refresh of the displayed `next` target, so it can continue showing the old target during that session even when the server-derived rank has changed.
- **Finding — awkward imperial load:** The backend target is rounded in kilograms, then the frontend converts and displays it in the user’s unit to one decimal place. A valid 2.5kg step can become a fractional pound value that cannot be loaded with the gym’s available plates.
- **Separate systems:** Medal tiers are based on workout count, total volume, level, best streak, and claimed quests. Account levels come from training XP and claimed rewards. Neither is directly awarded for hitting one displayed lift weight. Rank-up quests do depend on crossing rank bands.
- **Relevant code:** `backend/src/ranks/e1rm.ts`; `backend/src/ranks/ranks.service.ts` (`score`, `snapshot`, `nextRankTarget`); `backend/src/ranks/standards.ts`; `frontend/src/app/workout/session/[id]/page.tsx` (rank strip fetch); `frontend/src/app/(tabs)/ranks/types.ts` (`targetLabel`); `backend/src/gamification/gamification.service.ts`; `backend/src/gamification/rules.ts`.
- **Proposed fix:** Refresh rank details after a committed set (or when the session’s logged sets change). Label the target as an estimated-strength equivalent and show the pair together as “X weight × Y reps”; explicitly state that same/higher estimated 1RM advances the rank. Generate display targets using the user’s unit and a realistic load increment (or present an achievable rounded load plus the exact threshold), not an arbitrary decimal pound target. Decide and document the rep ceiling: either keep the 12-rep cap and make it visible, or revise the scoring model and standards so high-rep sets are handled intentionally. Keep medal/level requirements labelled separately from lift-rank targets.
- **Verification needed:** At the same reps, meet and exceed the displayed target and confirm the rank/target refreshes; test heavier but fewer reps and lighter but more reps around the same estimated 1RM; test 12 versus 13+ reps; inspect kg and lb targets for achievable plate increments; confirm warm-up sets remain excluded and bodyweight lifts use the intended effective load.

### RR-005 — Bodyweight history and the profile's current weight can disagree

- **Status:** Open
- **Priority:** High — rank scoring uses the profile weight
- **Reported:** User asks whether logged weights update the health/profile score.
- **Finding:** The Profile → Health bodyweight form calls `ProfileService.logHealth`, which writes a bodyweight history entry and updates `users.weightKg`. The Home bodyweight sheet and workout-finish flow enqueue `queueBodyWeight`, which syncs through `POST /body-weight`; `BodyWeightService.log` writes only the bodyweight history table. The rank engine reads `users.weightKg`, so weights entered through Home or Finish appear in history but do not update the bodyweight used for rank scoring. Deleting a bodyweight entry in Profile → Health also leaves `users.weightKg` untouched. In addition, Profile → Health currently sets `users.weightKg` to any entered value even when the entry date is backdated.
- **Relevant code:** `frontend/src/app/(tabs)/home/page.tsx` (`LogWeightSheet`); `frontend/src/app/workout/finish/[id]/page.tsx`; `frontend/src/app/(tabs)/profile/health.tsx` (`HealthPanel.add` and delete control); `frontend/src/lib/offline.ts` (`queueBodyWeight`, outbox flush); `backend/src/body-weight/body-weight.service.ts`; `backend/src/profile/profile.service.ts` (`logHealth`, `deleteHealth`); `backend/src/ranks/ranks.service.ts` (`snapshot`).
- **Proposed fix:** Use one server-side bodyweight write path for all entry points. After adding, editing, or deleting a bodyweight log, recalculate the current profile weight from the newest dated log; preserve the onboarding/profile weight as a fallback when no logs remain. A backdated entry should change history without replacing a newer current weight. Keep the Home and Finish flows on the offline outbox, and refresh profile/rank data after sync.
- **Verification needed:** Log a current weight from Home, Finish, and Profile → Health and confirm the history and rank engine use the same latest value; add a backdated entry and verify current weight stays unchanged; delete the newest entry and verify the previous entry becomes current; test offline Home/Finish logging through sync.

### RR-006 — Exercise tutorial media is not surfaced in the workout UI

- **Status:** Open
- **Priority:** Medium — exercise instruction and form guidance
- **Reported:** User asks for a 3D exercise form or video tutorial while training.
- **Finding:** The exercise catalog has written `instructions` and an array of still `images`; the detail endpoint returns them. The catalog list used by the frontend is deliberately slimmed to one thumbnail image and omits instructions. The frontend has an API helper for catalog details, but no callers were found. The workout picker and tracker show thumbnails; the tracker’s “How To” opens general logging guidance, not an exercise-specific movement tutorial. No video or 3D model field/viewer was found.
- **Relevant code:** `backend/src/exercises/catalog.service.ts` (`CatalogExercise`, `get`, `onModuleInit`); `backend/src/exercises/exercises.controller.ts` (`getCatalogExercise`); `frontend/src/lib/api.ts` (`catalogExercise`); `frontend/src/components/workout/exercise-picker.tsx`; `frontend/src/app/workout/session/[id]/page.tsx`.
- **Proposed fix:** Add an exercise-specific “How to do it” sheet from the exercise card. First wire the existing written instructions and still images through the detail endpoint; then add optional, licensed tutorial video URLs and/or a 3D asset only when the data has a named UI reader. Keep the sheet usable with no network by displaying cached text and poster/still images, and show clear loading/error states for streamed media.
- **Verification needed:** Open the tutorial from both picker and active session, confirm the right exercise’s instructions/media appear, validate missing-media fallback, and confirm returning to the active session preserves draft, focus, and rest-timer state.

## Resolved

None recorded yet.

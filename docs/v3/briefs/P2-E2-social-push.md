# P2-E2: push for what friends do, streaks and slipping lifts

**After:** P1-E5 and squad A's `PushService.notify`. Backend only.

**Goal.** The same words as the list reach the phone, and only when the switch allows it.

## Read first

`backend/src/notifications/words.ts` and `notifications.service.ts`. `backend/src/push/push.service.ts` and A's contract for `notify`. A checks the switches; this piece must not check them again, only pass the right `type`. `contracts/settings.md`, "Pushes".

## Build

`notifications/social-push.service.ts`, one method, `tell(userId, event)`: drops it if the sender is gone to the receiver, builds `wordsFor(event)`, calls `push.notify`. Never awaited by the request, never throws into it.

| When | Type | `tag` (a new one replaces the old on the phone) |
|---|---|---|
| Request saved as pending | `request` | `request:<from>` |
| Request accepted | `accepted` | `accepted:<from>` |
| Comment saved, not my own post | `comment` | `comment:<session>` |
| First reaction by that person on that post | `reaction` | `reaction:<session>`, at most one an hour per post |
| New tag row, and the post is visible to them | `tag` | `tag:<session>` |
| Routine sent | `routine` | `routine:<row>` |

`trained` and `passed`: `@Cron('*/5 * * * *')`. Look at workouts finished since the last run, kept in memory; the first run after a start only sets the mark. Workouts call no one, because Workouts → Social → Workouts is a module cycle. A workout that syncs days late has an old finish time and is not pushed.

`streak`: `@Cron` at 17:00, for a streak of 2 or more with nothing logged today. A's 17:00 reminder still carries the streak words until now, so one line there changes: with a streak of 2 or more and `notifyStreak` on, it skips that person. **Nobody gets two pushes for one evening** (ruling of 2026-08-07 in `MEMORY.md`). The Director clears that line in A's `reminders.service.ts`.

`slipping`: `@Cron` at 12:00, only on the day an item's `at` falls on, so once per lift.

Both hours are the person's own once D's time zone helper is in; until then, Dhaka.

## Prove it

`tools/checks/e-push.mjs`: subscribe a small local web server as the endpoint and count what arrives. `VAPID_*` is empty in every squad copy, so push is off there: start the backend for this check with a throwaway pair from `webpush.generateVAPIDKeys()` in the process environment. Never write it to a `.env` or commit it. web-push only sends over https, so if a local endpoint is refused, count calls at `sendNotification` instead and say so in your report. Comment → one push with the list's exact words. `notifySocial` off → none, and the list still shows it. Blocked → none. Ten reactions → one. Call the 17:00 job by hand for someone with a streak: one push, not two.

## Not in this piece

Permission screens and switches (A), workout and supplement reminders (A).

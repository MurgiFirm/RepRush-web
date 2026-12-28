# For the owner

Things only the owner can settle. Nothing here stops the screens.

1. **A real data-loss bug on the server, also in the live code.** When one save is refused while another is being written, the good one can be lost: 256 of 400 tries in Engineer B's test, 0 of 400 with the fix. The fix is small and server only, so it waits under the frontend-first order. Make an exception for it?
2. **"You both get 100 Spark."** The design says so; today claiming a code pays nobody. Pay it, or change the words? The referral quests also show 100, 350 and 800 Spark but pay 25, 100 and 200.
3. **Terms and privacy** will be drafts. Read them before launch.

## Must be real before anyone outside uses it

Block, report, trimmed public profiles and taking down a post run on sample data until the server is unparked. Until F-E9, `/leaderboard` shows everyone's bodyweight.

## Known gaps while the server is parked

- Logging bodyweight does not change ranks: `POST /body-weight` leaves `users.weightKg` alone.
- The server ignores the phone's start and finish times, so a workout synced late gets the wrong length and possibly the wrong day.
- Sex "average" is dropped by the server without a word. Goals are samples and vanish on reload. Three of the four programs are samples.

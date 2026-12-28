# Edge cases

Every row is a test. A squad's brief lists the numbers it must prove, and the reviewer checks each one by doing it, not by reading the code. Columns: what happens, what the app must do, who owns it (A Core, B Train, C Start, D Strength, E Social).

## Workout and data safety

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 1 | App is killed mid-set with numbers typed but not ticked | Reopens on the same set with the numbers still there | B |
| 2 | App is killed after an exercise was added, swapped, reordered or removed | The changed plan comes back, not the original (RR-001) | B |
| 3 | Workout is started, done and finished with no signal | All of it saves; Win screens run from the phone; ranks fill in after sync | B |
| 4 | Signal drops between sending a set and the reply | The set is stored once, never twice | B |
| 5 | The same workout is open in two tabs or on two phones | The newest edit wins per set; the other shows "Updated on another device" | B |
| 6 | Starting a workout while one is unfinished | Asks: resume, or bin the old one. Never two at once | B |
| 7 | Workout left open overnight or for days | Asks "Still going?" and offers to finish it at the last set's time | B |
| 8 | Finishing with no sets | "Nothing logged" screen; counts for nothing | B |
| 9 | Some sets typed but not ticked at Finish | Names how many; offers tick them all, or leave them out | B |
| 10 | A set with 0 reps, empty weight, or weight 0 | 0 reps cannot be ticked. Weight 0 is fine on bodyweight lifts and reads as "8 reps", not "0 kg × 8" | B |
| 11 | A typo such as 1100 kg or 500 reps | Asks "1,100 kg, really?" above 1.5 times their best or a sane ceiling; hard limits on the server too | B |
| 12 | Warm-up sets | Marked W; left out of volume, records and ranks | B |
| 13 | Un-ticking a set, or swiping it away | Undo for 5 s; stops the rest it started | B |
| 14 | Phone storage is full | Says so plainly at once; keeps the queue; never fails in silence | A, B |
| 15 | Same exercise added twice | Allowed; sets stay with their own card | B |
| 16 | Rank to beat changes after a strong set | The strip refreshes straight away (RR-004) | B, D |
| 17 | Machine without a barbell | Plate calculator is hidden | B |
| 18 | Weight that plates cannot make | Shows the nearest loads below and above | B |
| 19 | Finish is tapped twice, or during sync | One finish, one reward | B |
| 20 | Deleting or editing an old workout | Ranks, records, streak and totals recompute; rewards already claimed stay | E, B |
| 21 | A lift in history no longer exists in the catalog | Still shows by name; just is not ranked | B, E |

## Rest timer and the phone itself

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 22 | Screen locks during rest | Correct time on return; alert fires if the browser allows it | B |
| 23 | Phone clock is changed or crosses midnight | Timer never goes negative or past its length; the workout belongs to the day it started | B |
| 24 | Rest ends on another tab of the app | The docked bar says so; tapping it returns to the exact set | B |
| 25 | Silent mode, no vibration support (all iPhones) | Something visible always happens too | B, A |
| 26 | Incoming call or app switch while typing | Draft kept | B |
| 27 | Screen sleeps during a set | Screen stays awake in a workout where supported; released on leaving | B |

## Signing up and in

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 28 | Closes setup halfway, comes back tomorrow | Continues at the same question, also on another phone | C |
| 29 | Signs up with an email that already exists | Offers log in, with the email carried over | C |
| 30 | Google account matches an old password account | Same account and history, if Google says the email is verified | C |
| 31 | Google window is closed or refused | Back to the form with a calm line, no error code | C |
| 32 | Wrong password five times | Slows down, points at reset; same words whether or not the email exists | C |
| 33 | Reset code is wrong, expired or used | Each says what to do next | C |
| 34 | Invite link expired, used, or opened while logged in as someone else | Three separate messages | C |
| 35 | Name is one letter, 60 letters, emoji, Bangla or Arabic | Works; long names shorten with an ellipsis, never break the layout | C, all |
| 36 | Username taken, reserved ("admin") or rude | Says so while typing, offers a free one | C, E |
| 37 | Under the minimum age | Stops kindly, stores nothing | C |
| 38 | 29 February birthday, impossible dates | Age is right; impossible dates cannot be picked | C |
| 39 | Height or weight at the extremes, or switching units back and forth ten times | Value does not drift | C |
| 40 | Back button at every setup step, including the phone's own | One step back, answers kept, never out of the app by surprise | C |
| 41 | "Hold to commit" with a keyboard, screen reader or shaky hands | Has another way through | C |
| 42 | Session expires mid-workout | Workout carries on; login is asked after, then everything syncs | A, B |
| 43 | Logging out with unsent sets | Warns with the number, offers to send first | A |
| 44 | Another person logs in on the same phone | Sees none of the first person's cached data or queue | A |

## Ranks, streaks, goals and time

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 45 | No sex or bodyweight on the account | Asks for just those two before ranking; no broken badges | D |
| 46 | "Average of both" is chosen | A real blended standard, explained in one line | D, C |
| 47 | Bodyweight is changed from Home, Finish or Health | Same number everywhere; a backdated entry does not replace today's (RR-005) | D |
| 48 | Reps above 12 | Rank uses 12; the screen says so | D |
| 49 | Rank goes down after bodyweight changes or a long break | Says why, in words | D |
| 50 | Titan, Olympian and unranked | No "next rank" at the top; Olympian has no division; unranked is a real state | D |
| 51 | Fewer than 10 people in a league, or a tie | Promotion zones shrink; ties are broken the same way each time | D |
| 52 | Week turns over while the screen is open | Countdown reaches zero and reloads itself | D |
| 53 | Person trains in another country | Day follows the person, not the server. Today the server is fixed to Dhaka time, so each account needs a time zone | D, A |
| 54 | Clocks change (25 h or 23 h days) | Streak does not break or double | D |
| 55 | Workout from 23:50 to 00:40 | Counts once, for the day it began | D |
| 56 | Offline workout syncs two days late | Credits the day it was done; restores the streak and the freeze | D, B |
| 57 | Streak lost, freeze used, rank slipping, league result | Shown once, not once per phone, and never on top of each other | D |
| 58 | Goal date passes, goal is reached early, or the lift is already past it | Missed, done and "already there" are three different messages | D |
| 59 | Weight goal going up versus down | Progress fills the right way | D |
| 60 | Two workouts in one day | One streak day; both count for volume | D |

## People, safety and privacy

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 61 | Blocking someone | They vanish from search, feeds, boards, comments and tags both ways; the friendship ends; they are not told | E |
| 62 | Reporting a person, post or comment | Three taps, no essay needed; hidden for the reporter at once; lands in Admin | E, A |
| 63 | New account's posts | Go to Friends by default. Never public unless picked | E, B |
| 64 | "Hide my bodyweight" is on | Hidden in posts, public profile, comparisons and the share picture | E |
| 65 | Stranger opens a profile | Sees only name, lifter and what was made public. Never training times or "Training now" | E |
| 66 | Post turned private while someone is reading it | Their next tap says "This post is private now" | E |
| 67 | Tagged by a friend | Told once, can remove the tag, can switch tagging off | E |
| 68 | Friend request sent both ways at once, repeated or cancelled in flight | Ends as one friendship or none; never an error | E |
| 69 | Deleted account in feeds, comments, boards, tags | Gone, or "Deleted lifter" where a thread needs it | E, A |
| 70 | Comment with links, a script, 5,000 letters or only spaces | Plain text, 500 limit with a counter, blanks refused | E |
| 71 | Reacting twice fast, or offline | Ends on the last choice; syncs later | E |
| 72 | Comment fails to send | Text stays, with Try again | E |
| 73 | Shared profile or routine link opened signed out | A proper page with a sign-up button; comes back to it afterwards | E, C |
| 74 | Shared link was turned off, or the username changed | Says so; not a crash or an empty page | E |
| 75 | Own link, own code, own profile opened | Treated as yours: no "Add friend" on yourself | E |
| 76 | One friend, zero friends, 500 friends | Empty state, solo state and a paged list | E |

## Spark, medals and settings

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 77 | Claiming or buying twice, or on two phones | Paid once; the second says "Already yours" | E |
| 78 | Balance changes between opening and buying | Server decides; shows the real balance | E |
| 79 | Item was bought under the old design | Still owned and still usable, or refunded in Spark | E, A |
| 80 | Old saved theme does not exist any more | Falls to Ink; no flash or blank | A |
| 81 | Several wins at once | One queue: rank, streak, XP, medal, level. A Skip all after the second | B, E |
| 82 | Notifications blocked in the browser | Switches explain it, not pretend | A |
| 83 | Push on an iPhone that has not installed the app | Says it needs installing first | A |
| 84 | Deleting the account | Sign in again, type DELETE; removes everything including the Clerk user; offers a download first | A |
| 85 | Import: wrong file, 20,000 rows, pounds, other date order, repeats, unknown lifts | Preview first; matches lifts; skips repeats; can be undone | A |
| 86 | A new version arrives | Waits until no workout is running and nothing is typed | A |
| 87 | Removing the last admin, or yourself | Refused | A |

## Every screen

| # | What happens | What the app must do | Squad |
|---|---|---|---|
| 88 | Loading | Skeleton in the final layout after 150 ms; nothing jumps when data lands | all |
| 89 | Loading fails | Says what failed, Try again, and shows cached data if there is any | all |
| 90 | No data yet | Rep, one line, one button | all |
| 91 | Offline | Cached content plus the small offline line; buttons that need a signal say so | all |
| 92 | Double tap on any button | Runs once | all |
| 93 | Back, by arrow, swipe, Android button or Esc | Closes the top sheet first, then goes to the parent screen, even on a link opened cold | all |
| 94 | Leaving a form with changes | Asks; does not ask when nothing changed | all |
| 95 | 320 px wide phone, 430 px phone, landscape, tablet, desktop | No sideways scroll, nothing cut off; desktop keeps a phone-width column with the tabs at the side | all |
| 96 | Text set to 200% | Still readable and tappable | all |
| 97 | Notch, home bar, open keyboard | Buttons never hide behind them | all |
| 98 | Light and dark | Same quality in both; text at least 4.5 to 1 | all |
| 99 | Less motion | No rays, loops or springs; meaning is kept | all |
| 100 | Screen reader or keyboard only | Every control has a name, order makes sense, focus returns after a sheet closes | all |
| 101 | Pounds, or a comma as the decimal mark | Right everywhere, including pictures and pushes | all |
| 102 | Huge numbers: 1,284,500 kg, 1,000-day streak, level 100 | Shortens cleanly, stays on one line | all |
| 103 | Slow phone, slow signal | Usable within 3 s on a mid-range Android with 4G | all |
| 104 | Private browsing, storage switched off | Works online; warns that offline will not | A |

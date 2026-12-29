# F-A10: admin, the inbox and a message to everyone

**Needs:** F-A8, F-A5 (`lib/feedback-context.ts`). **Beside:** F-A9. Frontend only. Feedback is real; reports about people and messages to everyone are sample data.

**Goal.** Nothing a person sent disappears into a list nobody reads. And the admin can say one thing to everyone, once, without mailing them.

**Screens:** `reports` `/admin/reports`, `report` `/admin/reports/[id]`. New, drawn here: reports about people and posts `/admin/reports?tab=people`, message to everyone `/admin/message`.

## Read first

- `frontend/src/app/(tabs)/profile/feedback.tsx` 340 to the end: the admin half; goes. `backend/src/feedback/feedback.service.ts` 120–240.
- `docs/v3/contracts/social.md` part 5: `AdminReport`. `docs/v3/contracts/settings.md`: "Messages from an admin".
- The look: `screens-c.js` 207 and the two lines after it; `preview/admin.png`.

## Build

### `lib/api/safety.ts` (new) and `lib/api/news.ts` (new)

- `safetyApi.list(status, cursor)`, `.setStatus(id, status)`, `.remove(id)`: `// SAMPLE:` with the paths of part 5; six samples in `lib/sample/safety.ts`: person, post, comment, one with a note, one with `others: 2`, one already removed.
- `newsApi.all()`, `.send({ title, body, href? })`, `.takeBack(id)`: `// SAMPLE:` with the paths in settings.md; one old message.
- `lib/admin-reports.ts`: `useNewReports()` adds both kinds. Used by the badge and by Overview.
- Status words, in one place: **New** `new`; **Looking** `read`, `planned`; **Fixed** `done`, `declined`. Writing sends `new`, `read`, `done`. A `planned` report left on Looking isn't rewritten.

### `reports`, parent `/admin`

`BackBar title="Reports"`. `SegmentedTabs` **Feedback**, **People and posts** with their number of new ones. `ChipRow` "New 2", Looking, Fixed. Both in the address.

- Feedback: `feedbackApi.all()`, newest first, `MoreRows` after 20. `Card` each: `PersonRow` with name, sub "Bug, yesterday"; three lines of the text; "2 pictures". Name of a deleted account: "Someone who left". → `/admin/reports/<id>`.
- People and posts: `Card`: "Nia reported Omar", or "Someone reported …" when `reporter` is null; the reason; their note in quotes; what was `said`, in quotes, cut at three lines; "2 others reported this too". → a `Sheet` with all of it, `ChipRow` status, saved at once, and for posts and comments `line` **Take it down** → `ask` "Take down Omar’s comment?", "Nobody sees it any more. Omar isn’t told who reported it.", `danger`. `removed`: "Taken down". For a person: row "Open their page" → `/admin/members/<userId>`. **Never show the reporter's name outside this page.**
- Empty: New: `sleep`, "All quiet.", "Nobody’s complaining. Suspicious." Others: "Nothing here."

### `report`, `/admin/reports/[id]`, parent `/admin/reports`

One from `feedbackApi.all()`, there is no endpoint for one. Not in the list: "This report is gone." with **All reports**.

- `PersonRow`, sub "Yesterday, 18:20", → `/admin/members/<id>` when the author is known. `Card`: the topic in `rush-text`, the whole text as typed (`pre-wrap`, never as HTML), pictures 120 by 160 → a `Sheet` with the full one. `<img src="/api/feedback/<id>/image/<name>">` works through the login cookie; when it fails: a grey box "Picture didn’t load", because someone logged in through a token only has no cookie.
- `Card` "App version", "Phone" from `readContext`; "Not sent" for old ones. `ListRow` "Everything the phone sent" → the raw line, tap copies.
- "Status" `ChipRow`, `foot` **Save** → `setStatus` → list, toast "Saved." Unchanged: the button is **Done** and only goes back. Opening doesn't change the status.
- `end` `more`: **Delete report** → `ask` "Delete this report?", "Its pictures go too.", `danger`.
- There is no reply button: we have no way to answer inside the app. The email is on the member's page.

### Message to everyone, `/admin/message`, parent `/admin`

Row `bell` "Tell everyone something" in Overview's card.

- `Say pose="wave"`: "Keep it short. They’re between sets." `TextField` "Title" 60, "Message" `lines={4}` 400. `ListRow` "Where it leads" → `OptionList`: Nowhere, What’s new `/settings/new`, Workout `/workout`, Ranks `/ranks`, Friends `/friends`. A list, not a free address: a wrong link would go to everyone.
- A preview as it will look in the inbox: `Logo`, title in 700, body, "Just now".
- `foot` **Send to everyone** → `ask` `point`, "Send it to 42 people?", "It lands in everyone’s notifications. It buzzes only for people who switched on “New features”.", yes "Send it", no "Not yet". With sample data the toast is "Sample: nobody got this." `// SAMPLE:`
- `Group` "Sent before": title, "3 days ago", `more` → **Take it back** → `ask` "Take it back?", "It disappears from their notifications. Phones that already buzzed, buzzed.", then sub "Taken back".
- Draft kept as in F-A5. `useUnsavedGuard` isn't needed then.
- **Never call `POST /admin/announce`:** that one emails every account.

Delete `profile/feedback.tsx`, `feedback-admin` from `[...old]`'s list and from the old page; `/profile?view=feedback-admin` → `/admin/reports`.

## Edge cases

**62** reports about people land here. **66, 69** the thing reported is gone: `said` is what it said then, or "It’s already gone." **76** `MoreRows` for both. **88–91** "the reports". **92** send once. **93** parents. **94** draft. **100** pictures "Picture 1 from Leo". A `<script>` in a report shows as text.

## Prove it

390 px, Ink and Chalk:

1. As `test@` send feedback with a picture and `<b>hi</b>`. As `admin@`: badge 1 more, first in New, text as typed, version "2.0", the picture opens.
2. Looking, Save: gone from New. `GET /feedback/mine` as `test@`: `read`; F-A5's page says "Looking".
3. People and posts: change a status, take one down. Reload: samples are back.
4. Message: preview; send; the honest toast; in "Sent before" until a reload. The API log shows no mail.
5. `reprush.sample` = `fail`: the Feedback tab still works. 320 px.
6. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

The server's side of reports (P1-E4) and messages. Suspending someone: there is no such state; an admin can only remove.

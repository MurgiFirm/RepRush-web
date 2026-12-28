# F-A11: Terms and Privacy

**Needs:** kit A1 to A4, F-A1. **Beside:** everything. Small: half an hour of building, and an owner who has to read it. Frontend only.

**Goal.** Two short pages a person can actually read, that say what the app really does. **The text is a draft. The owner approves it before launch, and the page says "Draft" until then.**

**Screens, drawn here:** `/terms`, `/privacy`. `/sign-up` (F-C2) and `about` (F-A5) link to them.

## Read first

- `F-C2-signup-and-login.md`, the line "By signing up you agree…".
- `frontend/src/lib/api/client.ts` 30–57, `PUBLIC_ROUTES`: **the Director adds `/terms` and `/privacy`**, or a signed-out reader with an old token is thrown to `/login`.

## Build

- `app/terms/page.tsx`, `app/privacy/page.tsx`, outside `(tabs)`: they open signed out. `BackBar`, title "Terms" and "Privacy". Where back goes: `/settings/about` when logged in, `/sign-up` when not.
- `components/legal/legal-page.tsx` draws one text: "Last changed <date>" in `t-s text-mute`; "The short version", a `Card` of four lines; then sections, `h2` in `t-d3`, paragraphs in `t-body`, real `<ul>`. Column as everywhere, line height 1.6, text can be selected. No Rep: this page is serious.
- The text is in `lib/legal.ts` as data: `{ changed: string; short: string[]; sections: { title; body: (string | string[])[] }[] }` twice; a `string[]` is a list. Plus:

```ts
/** Set by the owner, never by a coder. While null, both pages say "Draft". */
export const APPROVED: { date: string } | null = null;
export const OPERATOR = { name: '[NAME OF THE OPERATOR]', contact: '[CONTACT EMAIL]', country: '[COUNTRY]', backups: '[HOW LONG BACKUPS ARE KEPT]' };
```

- While `APPROVED` is null or a value of `OPERATOR` still has a `[`: a `Card tone="dashed"` on top, "Draft. Not in force yet." `tools/checks/legal.mjs` prints what is missing; with `--launch` it fails on it. The Director puts that in the launch checklist.
- Works offline once visited. Printing: black on white (`@media print`, hide the bar).

Copy the texts below exactly, straight quotes as typographic ones.

## Terms

**The short version**
- RepRush is free. It counts your lifts and compares them.
- Your data stays yours. You can leave whenever you like.
- Be decent to other people here.
- It's an app, not a doctor or a coach.

**Who we are.** RepRush is run by {name}, in {country}. Write to us at {contact}.

**Who can use it.** You need to be 13 or older. If the law where you live asks for a parent's permission at your age, get it first. One person, one account.

**Your account.** Keep your password to yourself. If someone else gets in, change it and tell us. Things done with your account count as done by you, until you tell us.

**Lifting is at your own risk.** RepRush suggests weights and workouts from numbers, not from knowing you. It can be wrong. Don't lift what doesn't feel safe, use a spotter, and ask a doctor first if you have an injury, a condition, or are pregnant. Pain means stop. Nothing in the app is medical advice, and that includes the pages about supplements.

**Ranks, streaks and Spark.** They are a game. Ranks are estimates, and we may change how they are worked out. Spark can't be bought, sold, or turned into money, and is worth nothing outside the app.

**What you post.** What you write and upload stays yours. You allow us to store it and to show it to the people you chose. Only post what you have the right to post.

**What isn't allowed:**
- harassing, threatening or shaming anyone, for their body or their numbers or anything else
- hate, sexual content, or anything illegal
- pretending to be someone else
- selling things, or advice on using steroids
- breaking in, overloading the app, or copying other people's data out of it

**If someone breaks this.** You can report and block people in the app. We can take down a post or remove an account. If we remove yours, we'll tell you why, unless the law forbids it.

**If you leave.** You can delete your account in Settings, under Account. The Privacy page says what happens to your data.

**If the app breaks.** RepRush is run by a very small team, on one small computer. It will be down sometimes, and one day it may stop. We'll give notice where we can, so you can download your data. We do our best, but we can't promise it always works or never loses anything.

**What we answer for.** We don't limit anything the law says can't be limited, such as harm we cause on purpose or through gross carelessness. Apart from that, as far as the law allows, we aren't liable for losses from using a free app, or for injuries from training.

**The code.** RepRush is free software under the AGPL 3.0. That licence covers the code. These terms cover this site and your account on it.

**Changes.** When we change something that matters, we tell you in the app before it counts. If you don't agree, you can delete your account.

**The law.** The law of {country} applies. If you live somewhere that gives you stronger rights as a consumer, you keep them.

## Privacy

**The short version**
- We store what you type and what you lift, to run the app. Nothing else.
- No ads, no trackers, and we don't sell data.
- You choose who sees each workout. Your bodyweight is hidden unless you show it.
- You can take your data with you, or delete all of it.

**Who is responsible.** {name}, in {country}. Ask anything at {contact}.

**What we store**
- *Your account:* email, name, username, and your password in a scrambled form we can't read back. If you use Google or Facebook, an id that links the two, and your name and email from them. We never see that password.
- *About you:* sex, age, height, bodyweight, experience, goal, where you train, your equipment, and injuries if you tell us. Profile picture or character, and your bio.
- *Your training:* workouts, sets, notes, records, routines, plans and goals, and sets you deleted, so that Undo and syncing work.
- *Health, if you use those pages:* bodyweight over time, measurements, creatine and supplements.
- *With other people:* friends, reactions, comments, who invited you, who you blocked, and reports.
- *Settings:* your switches, your time zone, and, if you allow notifications, the address your phone gives us for them.
- *What you send us:* feedback, its pictures, your app version and what kind of phone and browser you use.

Some of this is about your health: injuries, measurements, bodyweight and supplements. You don't have to fill in any of it, apart from sex, age and bodyweight if you want ranks. By filling it in, you agree that we use it for the parts of the app that need it, and you can empty it again.

**What we use it for.** To show you your training, work out ranks and suggestions, let friends see what you share, send the notifications and emails you'd expect, keep accounts safe, and fix what you report. No computer makes decisions about you that matter outside a game.

**Who sees what**
- *Everyone, also without an account:* your username, name, picture, rank, medals and how many workouts you've done, unless you make your profile private. Posts you share with everyone, with the day but not the time.
- *Your friends:* the workouts you share with them, your lifts, your streak, and that you're training right now, unless you switch that off.
- *Nobody but you:* bodyweight, unless you show it on a post. Health pages, notes, goals, email and Spark.
- *Admins:* the people who run RepRush can see members' names, emails, workouts and reports, and could reach everything that is stored. They look only to run the app and to help.

**Who helps us run it**
- *Clerk* handles signing up and logging in, and the codes we email for that. *Google* and *Facebook* do, if you pick them.
- *Cloudflare* carries all traffic between you and us, so it sees your IP address.
- *Resend* delivers our emails, so it sees your address and what we write.
- *jsDelivr* delivers the photos of lifts, so it sees your IP address when they load.
- *Apple, Google, Mozilla or Microsoft* deliver notifications, depending on your phone and browser.

Some of them are outside your country, for example in the United States. We give your data to nobody else, unless a law forces us to.

**Where it is.** In one database on a computer we run ourselves, in {country}. The connection is encrypted. The computer keeps technical logs, which can hold your IP address and errors, to find problems.

**On your phone.** One cookie and a stored key that keep you logged in, and a copy of your recent data so the app works without signal. Clerk sets its own cookies to log you in. No cookies for advertising. Logging out removes your data from the phone, except workouts that haven't been sent yet.

**How long.** As long as you have an account. Delete it, and your workouts, posts, comments, pictures and login are removed at once. Backups still hold them for {backups}. A report you made about someone stays, without your name.

**What you can do**
- See and change it: Profile and Settings.
- Take it with you: Settings, Account, Download everything.
- Delete it: Settings, Account, Delete account.
- Object, or ask what we have: {contact}. We answer within a month.
- Complain: to the data protection authority where you live.

**Children.** RepRush is for people aged 13 and up. If someone younger tries, we delete the sign-up. If you think a child got in, write to us.

**Changes.** We tell you in the app before a change that matters. The date on top says when this last changed.

## For the owner, before `APPROVED` is set

Put this list in your report, word for word; it is what the owner has to know.

1. Fill in the four values of `OPERATOR`. A contact address will be public.
2. **These sentences are not true until the server is built:** deleting your account and removing the Clerk login (P1-A5); "Download everything" (P1-A5); a private profile, blocking, "training right now" and hiding the time of day being kept by the server and not only by the phone (P1-E1 to E3); reports reaching us (P1-E4); undoing "a sign-up by someone under 13" (P1-C2). Launch after those, or take the sentences out.
3. This was written by reading the code, not by a lawyer. The parts on health data, children's consent and liability deserve one, above all if people in the EU or UK can sign up.
4. "We tell you in the app" needs the message to everyone (F-A10) to be real.
5. A new table or a new outside service means a new line here. The person who adds it changes the text.

## Edge cases

**91** offline after one visit. **93** back when opened cold. **95, 96** 320 px, 200% text. **98** Ink and Chalk. **100** headings in order, lists are lists; `lang="en"`.

## Prove it

1. `node tools/checks/legal.mjs`: lists four values and "not approved", exit 0. With `--launch`: exit 1.
2. `bash tools/check.sh quick && node tools/stack.mjs up <your copy>`. Private window: `/terms` and `/privacy` open; back → `/sign-up`. With `localStorage.reprush_token = 'x'`: still open, no jump to login.
3. Logged in, from About: back → About.
4. "Draft. Not in force yet." on both. Set `APPROVED` and the values by hand: gone, and no `{` or `[` anywhere on the page. Put them back.
5. `node tools/stack.mjs down <your copy> && bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Asking people to agree again after a change. A cookie banner: there is nothing to refuse, both cookies are needed to log in; the lawyer's word goes over ours.

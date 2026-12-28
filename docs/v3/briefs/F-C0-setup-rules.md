# F-C0: setup's rules, and where a login lands

**Needs nothing: no kit, no screen. Start now.** F-C1 to F-C7 build on it. Frontend only.

**Goal.** Put the tested rules for setup and for "where do I go after logging in" into the app, plus the hook that saves each answer. Nothing a person sees changes.

## Read first

- `docs/v3/contracts/account.md`, section "Today: frontend first".
- `docs/v3/contracts/code/setup.ts` and `next-path.ts`, whole. They are written and checked. Don't rewrite them.
- `frontend/src/lib/auth-context.tsx`: `useAuth()`. `frontend/src/lib/api/profile.ts`: `profileApi.update`. `frontend/src/lib/api/errors.ts`. `queueBodyWeight` in `frontend/src/lib/offline/body-weight.ts`.
- `frontend/src/components/ui/user-avatar.tsx` 45–56 and `components/art/mascot.tsx` 30 and 124: why step 5 is needed.

## Build

1. Copy `contracts/code/setup.ts` and `next-path.ts` to `frontend/src/lib/`, unchanged. If squad E already added a `next-path.ts`, this one replaces it: same names, same rules.
2. Copy `contracts/code/setup-rules.mjs` to `tools/checks/`.
3. `lib/auth-context.tsx`: add to the `User` type `equipment?: string; limitations?: string; preferences?: string` (JSON strings, as the server sends them). Nothing else in that file.
4. `lib/use-setup.ts` (new):

```ts
export interface Setup {
  ready: boolean                 // false on the first render, so server and phone draw the same
  status: Status
  answers: Answers
  waiting: number                // answers the server has not confirmed
  problem: string | null         // words to show when the server refused; null for "no signal"
  save<Q extends Question>(q: Q, value: Answers[Q]): StepId      // keep, queue, send; gives the next step
  send(): Promise<boolean>       // true when nothing waits any more
  finish(): Promise<boolean>     // send(), then finishSetup(id), then refresh()
}
export function useSetup(): Setup
```

- **Loading**, in an effect once `user` is known: `loadSetup(user.id)`. When that is null and `setupStatus` is not, the person logged out half way: use `{ answers: fromUser(user), unsent: [] }` and store it.
- **`save` never waits for the network.** Write to the phone first. Add the question to `unsent`, unless its step is `local`. Start `send()` without awaiting it. Return `nextStep(q)`. The hook does not navigate.
- `save('weight', …)` also calls `queueBodyWeight(kg)`, but only when the number differs from the stored one: going back and forward must not log it twice.
- **`send`**: one at a time, held in a module variable, so two screens share it. Take a copy of what is stored, `profileApi.update(toPatch(copy.answers, copy.unsent))`, then `storeSetup(id, settle(loadSetup(id), copy))`, and again while something is unsent. Always use the `id` from when it started.
- Remember `getToken()` before each request. When it has changed, stop: someone else is logged in, and these answers are not theirs.

| Answer | Do |
|---|---|
| 200 | Settle, go on |
| No answer, 408, 429, 5xx | Keep everything, `false`, `problem` null |
| 401 | Keep everything, `false`, and `refresh()` |
| Any other 4xx | Keep everything, `false`, `problem = errorWords(e, "Couldn’t save that. Try again.")` |

- Send again on `window`'s `online` event, and on mount when something waits.
- `finish` false leaves the status `open`. Calling it twice is safe.

5. `components/ui/user-avatar.tsx`: an `avatarId` the old mascot does not know draws `idle`. Setup is about to store `omar`, `nia` and four more, and **today `ARMS['omar']` is undefined, so `.map` throws and the whole app shell goes blank**. Check against the mascot's own list of poses, exported for this. Look for other places that pass `avatarId` to `<Mascot>` and give them the same guard.

## Edge cases

**28** same phone. **38** and **39** in `setup.ts`. **44** the token check and one key per account. **73** `safeNext`. **91** nothing is lost without signal. **92** `save` twice is the same as once. **104** the check runs with storage off.

## Prove it

```bash
node tools/checks/setup-rules.mjs                              # setup rules ok: storage on and storage off
TZ=America/New_York node tools/checks/setup-rules.mjs          # the same
bash tools/check.sh quick
node tools/stack.mjs up <your copy> --build
```

`--build` matters: a compiled backend from parked work may still be lying in `dist`, and answers differently.

1. In Chrome as `maya@reprush.test`, set `avatarId` with `fetch('<api>/api/profile', { method: 'PATCH', … body: '{"avatarId":"omar"}' })`, reload `/home`: the page draws, with the default mascot. Set it back to `idle`.
2. A throwaway page of yours (don't commit it) that calls `save('goal', 'health')`: the request goes out and `waiting` becomes 0. Offline: `waiting` is 1, still 1 after a reload, 0 soon after going online.
3. `/login`, `/welcome`, `/home` look as before. `bash tools/check.sh`: ALL CHECKS PASS.

## Not in this piece

Any use of `landing` or `openSetup` (F-C2). Any screen.

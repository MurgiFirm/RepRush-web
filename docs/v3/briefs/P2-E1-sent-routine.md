# P2-E1: a routine from a friend

**After:** P1-E1, P1-E5. **Needs:** `sent_routines`. Can be built beside any other Phase 2 piece.

**Goal.** Send one of your routines to friends. The friend sees it, and Add makes a copy that is theirs.

## Read first

- `backend/src/profile/routine-shape.ts`: `parseExercises` drops an exercise it doesn't know. So `claimSharedFolder` in `routines.service.ts` loses every lift the owner made themselves, because `custom:12` belongs to the owner.
- `backend/src/profile/routine.entity.ts`. `docs/v3/SCREENS.md`: `gotroutine`, `sendroutine`.

## Build

**`social/routine-copy.ts`**, plain functions, so B can use them for shared folders too:

```ts
packRoutine(exercises: RoutineExercise[], own: UserExercise[]): PackedExercise[]   // no weights, no notes; own lifts carry { name, primaryMuscle, equipment, mechanic }
unpackFor(userId: number, packed: PackedExercise[], repo: Repository<UserExercise>): Promise<RoutineExercise[]>   // finds the same own lift by name and muscle, or makes it
```

**`sent-routines.controller.ts`, `sent-routines.service.ts`**

```ts
POST /social/routines/send { routineId: number; userIds: number[] } → { sent: number }
GET  /social/routines/:id    → { id; name; from: PersonCard; exercises: { name; sets: number; reps: string }[]; minutes: number; state: null | 'added' | 'declined' }
POST /social/routines/:id/add     → { routineId: number }
POST /social/routines/:id/decline → { ok: true }
```

- Send: my routine, at least one exercise, friends only, 10 at most, others left out in silence. 30 a day → `slow_down`. The same routine waiting for the same friend is replaced, not doubled.
- Read, add, decline: only the receiver, and not if the sender is gone; else 404 `routine_unavailable`, "This routine isn't here any more."
- Add: **first** set `state` with one update that only matches `state IS NULL`; only if it changed a row, make the copy, loose, named as sent, 60 letters at most. A second tap returns the same routine. Self-check nothing here; the race is in the check script.
- `reps`: `"5"` when all sets agree, `"8 to 12"` otherwise. `minutes`: 40 s a set plus its rest, to the nearest 5.
- Decline tells nobody. Deleting the original changes nothing.

Screen `gotroutine` at `/friends/routine/[id]`, from the kit: face and bubble, name with "5 exercises, about 65 min", the list, "You get your own copy. Nia's stays as it is.", **Add to my routines**, **No thanks**. Already added: "It's in your routines" with a button there. The `sendroutine` sheet is B's; give them the send call.

## Prove it

`tools/checks/e-routine.mjs`: hero sends a routine with one own lift to Maya; two adds at once → one routine, with that lift present and no weights or notes; editing hero's changes nothing; a third person gets 404; blocked sender → 404. Then click it through on 4150, dark and light, 320 px.

## Not in this piece

Sharing folders by link (B), messages with a routine.

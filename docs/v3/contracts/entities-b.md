# Entities: squad B

Three nullable columns and two new tables. All are needed before P1-B1 starts. Every added column rebuilds its table (see `entities-e.md`), so add all squads' columns in one go.

## Columns on existing tables

```ts
// workouts/gym-session.entity.ts. Add `Index` to the typeorm import, and this line above the class:
@Index(['userId', 'clientId'], { unique: true })

/**
 * The phone's own id for this workout: the queue entry that started it. Starting twice with one id gives
 * one workout, even after the idempotency key has expired (keys live 30 days, a queue can be older).
 * Null = started before v3, or made by the Rank Calculator. The unique index allows any number of nulls.
 */
@Column({ nullable: true })
clientId: string;
```

```ts
// workouts/workout-set.entity.ts. Add `Index` to the typeorm import, and this line above the class:
@Index(['sessionId', 'clientId'], { unique: true })

/** Id of the row in the plan this set was ticked on. Two phones ticking the same row make one set. Null = logged before v3; addressed as `srv-<id>`. */
@Column({ nullable: true })
clientId: string;

/** When the person last changed this set, in ms, by the phone's clock corrected to ours. The newest edit wins. Null = never changed since v3, so any edit wins. */
@Column({ type: 'integer', nullable: true })
editedAt: number;
```

| Column | Written by | Read by |
|---|---|---|
| `gym_sessions.clientId` | `startSession` (B1) | `startSession`, to find the workout again |
| `workout_sets.clientId` | `putSet` (B2) | `putSet`, `removeSet`, and the phone, to put a set on its row |
| `workout_sets.editedAt` | `putSet` (B2) | `putSet`, `removeSet`, `/live` |

## New file `backend/src/workouts/removed-set.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A set that was taken away, so a slower phone still holding it cannot put it back.
 * Rows older than 60 days are deleted by WorkoutsService.
 * Keep the name `sessionId`: deleting a workout clears tables by it.
 */
@Entity('removed_sets')
@Index(['sessionId', 'clientId'], { unique: true })
export class RemovedSet {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  sessionId: number;

  /** `workout_sets.clientId`, or `srv-<id>` for a set from before v3. */
  @Column()
  clientId: string;

  /** When it was removed, in ms. A later edit (Undo) brings the set back. */
  @Column({ type: 'integer' })
  editedAt: number;

  @CreateDateColumn()
  createdAt: Date;
}
```

## New file `backend/src/workouts/exercise-note.entity.ts`

```ts
import { Column, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** One person's note on one lift ("seat on 4"), shown every time they do it. Private. An emptied note deletes the row. */
@Entity('exercise_notes')
@Index(['userId', 'exerciseId'], { unique: true })
export class ExerciseNote {
  @PrimaryGeneratedColumn()
  id: number;

  /** Keep this exact name: account deletion clears tables by it. */
  @Column()
  userId: number;

  /** Catalog id or `custom:<n>`. */
  @Column()
  exerciseId: string;

  @Column({ type: 'text' })
  text: string;

  /** Show it on the lift's card. Null = yes. */
  @Column({ nullable: true })
  pinned: boolean;

  /** ms, from the phone. The newest edit wins. */
  @Column({ type: 'integer' })
  editedAt: number;

  @UpdateDateColumn()
  updatedAt: Date;
}
```

## Not added, on purpose

- **`idempotency_keys` response:** the Director's column.
- **`gym_sessions.hideBodyweight`:** E's. **Time zone and day:** D's.
- **When the plan was changed:** `editedAt` sits inside the plan's JSON.
- **"Closed by the server, not finished by hand":** `completedAt` set and `privacy` null says it.
- **Records:** worked out from the sets.
- **Account deletion (A):** `exercise_notes` is found by `userId`. `removed_sets` has only `sessionId`; the orphan sweep in `UsersService` covers it, `deleteUser` does not, same as `session_tags`.

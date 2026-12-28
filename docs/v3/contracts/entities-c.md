# Entities: squad C

One new table and one nullable column. The Director adds both before C1 starts.

## New file `backend/src/onboarding/setup-progress.entity.ts`

```ts
import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Where a new account is in setup. One row per account that still owes setup or has finished it.
 *
 * **No row means setup is not owed.** Every account made before v3 has no row, so none of
 * them can be sent back into setup. Only sign-up and a first-time invite create a row
 * (`OnboardingService.open`). Do not backfill this table.
 *
 * `userId` keeps that exact name: `UsersService.deleteUser` clears tables by it.
 */
@Entity('setup_progress')
@Index(['userId'], { unique: true })
export class SetupProgress {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  /**
   * JSON object, step id to answer, one key per saved step. `null` as a value means skipped.
   * The next question is the first one with no key, so no "current step" is stored.
   * Cut down to `hasplan` when setup finishes: nothing reads the rest after that.
   */
  @Column({ type: 'text', nullable: true })
  answers: string;

  /** Null while setup is still owed. */
  @Column({ type: 'datetime', nullable: true })
  finishedAt: Date;

  /** Set once the tour is done or skipped, so no other phone shows it again. */
  @Column({ type: 'datetime', nullable: true })
  tourDoneAt: Date;
}
```

The connection finds it by file name (`**/*.entity`). `app.module.ts` needs no change: `AuthModule` imports `OnboardingModule`.

## `backend/src/users/user.entity.ts`, one column after `inviteToken`

```ts
  /**
   * When the current invite was sent. Null for invites sent before v3, which never run out:
   * an old link in somebody's inbox must keep working. Read by `inviteState` in `auth/invite.ts`.
   */
  @Column({ type: 'datetime', nullable: true })
  inviteSentAt: Date;
```

| Column | Written by | Read by |
|---|---|---|
| `setup_progress.*` | `OnboardingService` only | `OnboardingService` only. Others use `user.setup` |
| `users.inviteSentAt` | `UsersService.createUser` and `createOrRefreshInvite` (two lines, see Ask) | `inviteState` |

**Ask to the Director:** `users.service.ts` is squad A's file. Let P1-C1 add those two lines. If not, A adds them, and until then invites simply never run out.

No column for "mindshare" or "energy" on `users`: nothing in the app reads them, so they live in `answers` until setup ends.

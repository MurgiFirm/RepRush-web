# Entities: squad A

Two new tables and two nullable columns. The settings, pushes, deletion and download need none. Everything but `passwordSetAt` is for Phase 3, listed now because every added column rebuilds its table, so all columns should land in one go.

## Columns on existing tables

```ts
// users/user.entity.ts, after `clerkUserId`
/**
 * When this person last chose a password themselves. Null together with a `clerkUserId` means they
 * sign in with Google or Facebook and hold a random password they have never seen, so Account
 * offers "Set a password" instead of asking for the current one. Null without a `clerkUserId`
 * is an account from before v3, which has always had one.
 */
@Column({ type: 'datetime', nullable: true })
passwordSetAt: Date;

// workouts/gym-session.entity.ts
/** The import that made this workout (`import_runs.id`). Null = logged in the app. Read by undo, and by rewards, which an imported workout does not earn. */
@Index()
@Column({ nullable: true })
importId: number;
```

| Column | Written by | Read by |
|---|---|---|
| `users.passwordSetAt` | `UsersService.updatePassword`, `activate`, `adminResetPassword` (A5); `register` with a password (C) | `GET /users/me/login-kind`, change password (C) |
| `gym_sessions.importId` | the import (P3) | undo, history's "Imported" label (E), rewards (E) |

`gym-session.entity.ts` needs `Index` added to its import from `typeorm`.

## New file `backend/src/import/import-run.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One CSV import, so it can be undone (case 85).
 * Its workouts point back here through `gym_sessions.importId`; how many there are is counted, not stored.
 */
@Entity('import_runs')
export class ImportRun {
  @PrimaryGeneratedColumn()
  id: number;

  /** Keep this exact name: account deletion clears tables by it. */
  @Index()
  @Column()
  userId: number;

  /** 'strong' | 'hevy' | 'fitnotes' | 'other', recognised from the headings. */
  @Column({ nullable: true })
  source: string;

  @Column({ nullable: true })
  fileName: string;

  /** JSON string[]: own exercises this import created. Undo removes those that nothing else uses. */
  @Column({ type: 'text', nullable: true })
  createdExercises: string;

  /** Set by undo. The row stays, so the result page still makes sense when opened again. */
  @Column({ type: 'datetime', nullable: true })
  undoneAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
```

## New file `backend/src/admin/announcement.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A message from an admin to everyone. Shown in Notifications as type `news` (E reads it there),
 * and pushed to people who switched `notifyNews` on.
 */
@Entity('announcements')
export class Announcement {
  @PrimaryGeneratedColumn()
  id: number;

  /** Who sent it. Null once that account is deleted. */
  @Column({ nullable: true })
  authorUserId: number;

  @Column()
  title: string;

  @Column({ type: 'text' })
  body: string;

  /** A path inside the app, or null for none. */
  @Column({ nullable: true })
  href: string;

  /** Taken back by an admin. Null = showing. */
  @Column({ type: 'datetime', nullable: true })
  removedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
```

## Not added, on purpose

- **Theme:** on the phone, it must be known before the first paint.
- **Feedback status "Looking" and "Fixed":** `feedback.status` already holds them. Looking is `read` or `planned`, Fixed is `done` or `declined`; the page writes `read` and `done`.
- **"Shown once" for install, notifications and What's new:** on the phone, because each is about this phone.
- **Time zone:** D's column.

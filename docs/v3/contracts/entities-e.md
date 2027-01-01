# Entities: squad E

Four new tables and four nullable columns. Paste as they are. All of them are needed before P1-E1 starts, except `sent_routines` (P2-E1).

Warning for the Director: with TypeORM 0.3.30 on SQLite **every added column rebuilds its table**, nullable or not (`AbstractSqliteQueryRunner.addColumns` → `recreateTable`). The comments in `user.entity.ts` and `gym-session.entity.ts` say otherwise. So add all squads' columns in one go, and rehearse on a copy of the live database in Phase 5. New tables have no such cost.

## Columns on existing tables

```ts
// users/user.entity.ts
/** When this person last opened Notifications. Null = never. Written by POST /notifications/seen, read by the unread count. */
@Column({ nullable: true, type: 'datetime' })
notificationsSeenAt: Date;

// workouts/gym-session.entity.ts
/** Hide the author's bodyweight on this post. Null = hidden: an old post must not start showing it. Written by finish and PATCH /social/posts/:id, read by PostsService. */
@Column({ nullable: true })
hideBodyweight: boolean;

// social/friendship.entity.ts
/** "Tell me when they train", one per side. The date is when it was switched on, so older workouts are not announced. Null = off. */
@Column({ nullable: true, type: 'datetime' })
requesterAlertsAt: Date;

@Column({ nullable: true, type: 'datetime' })
addresseeAlertsAt: Date;
```

## `social/user-block.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One row per block, in the direction it was made. It hides both people from each other.
 * Its own table, not a friendship status: a block outlives the friendship it ends, and each side can block the other.
 * Read only through PeopleService, so no query can forget it.
 */
@Entity('user_blocks')
@Index(['userId', 'blockedUserId'], { unique: true })
export class UserBlock {
  @PrimaryGeneratedColumn()
  id: number;

  /** Who blocked. */
  @Column()
  userId: number;

  @Index()
  @Column()
  blockedUserId: number;

  @CreateDateColumn()
  createdAt: Date;
}
```

## `social/report.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Someone reported a person, a post or a comment.
 * `said` keeps the words as they were, because the author can edit or delete them before an admin looks.
 * There is no `userId` or `sessionId` column on purpose: the sweeps in UsersService delete by those names, and a report must outlive the post it is about.
 */
@Entity('reports')
@Index(['reporterId', 'kind', 'targetId'], { unique: true })
export class Report {
  @PrimaryGeneratedColumn()
  id: number;

  /** Null once the reporter's account is deleted. */
  @Column({ nullable: true })
  reporterId: number;

  /** 'person' | 'post' | 'comment' */
  @Column()
  kind: string;

  /** User id, session id or comment id, by `kind`. */
  @Column()
  targetId: number;

  /** Whose person, post or comment it is. */
  @Index()
  @Column()
  subjectUserId: number;

  /** One of REPORT_REASONS in reports.service.ts. */
  @Column()
  reason: string;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({ type: 'text', nullable: true })
  said: string;

  /** 'new' | 'looking' | 'fixed'. Null reads as 'new'. */
  @Column({ nullable: true })
  status: string;

  /** When an admin took the content down. */
  @Column({ nullable: true, type: 'datetime' })
  removedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
```

## `social/session-tag.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A friend tagged in a workout. Who tagged them is the session's owner, so it is not stored.
 * One row per person per workout for good: untagging sets `state`, so tagging again never tells them twice.
 */
@Entity('session_tags')
@Index(['sessionId', 'userId'], { unique: true })
export class SessionTag {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  sessionId: number;

  /** Who is tagged. */
  @Index()
  @Column()
  userId: number;

  /** Null = showing. 'off' = the owner took it off. 'refused' = the tagged person did, and the owner cannot put it back. */
  @Column({ nullable: true })
  state: string;

  @CreateDateColumn()
  createdAt: Date;
}
```

## `social/sent-routine.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A routine one friend sent another. `exercises` is a copy made when it was sent, because the sender may change or delete theirs before it is opened.
 */
@Entity('sent_routines')
export class SentRoutine {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  fromUserId: number;

  /** Who received it. */
  @Index()
  @Column()
  userId: number;

  @Column()
  name: string;

  /** JSON, the shape of `routines.exercises`, without weights and notes. Own exercises carry `custom: { name, primaryMuscle, equipment, mechanic }`. */
  @Column({ type: 'text' })
  exercises: string;

  /** Null = waiting, 'added', 'declined'. */
  @Column({ nullable: true })
  state: string;

  @CreateDateColumn()
  createdAt: Date;
}
```

## Everything that names a user (case 69, for A's account deletion)

`UsersService.deleteUser` and `sweepOrphanedRows` find tables by the column name `userId`. The others go into A's `PERSON_COLUMNS` (`backend/src/users/person-data.ts`):

| Table and column | On deletion |
|---|---|
| `user_blocks.blockedUserId` | delete the row |
| `sent_routines.fromUserId` | delete the row |
| `reports.subjectUserId` | delete the row |
| `reports.reporterId` | set `reporterId` and `note` to null, keep the report |
| `session_tags.sessionId` for the person's own workouts | delete the row (the sweep covers it, `deleteUser` does not) |
| `friendships`, `users.referredByUserId`, `post_reactions`, `post_comments` | already handled |

Found by `userId` with no change: `user_blocks`, `session_tags`, `sent_routines`. Files on disk: feedback images only. Comments of a deleted person go with the account; threads are flat, so nothing needs a "Deleted lifter" stand-in. If a row is ever missing its person, screens show "Deleted lifter" with no link.

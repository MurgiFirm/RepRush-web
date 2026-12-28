# Entities: squad D

Eleven nullable columns and two new tables. All before P1-D1 starts, in the same go as the other squads' columns (every added column rebuilds its table, see `entities-e.md`).

## Columns on existing tables

```ts
// users/user.entity.ts
/** IANA zone of this person's phone, e.g. `Europe/London`. Null = Asia/Dhaka, which is what the server used for everyone before v3. Read it through `zoneOf(user)` in `common/day.ts`. */
@Column({ nullable: true })
timeZone: string;
```

```ts
// workouts/gym-session.entity.ts
/** The zone the person was in when this workout began. Which day a workout belongs to is read from this and `startedAt`, so flying home never moves old days. Null = before v3, Asia/Dhaka. Read it through `sessionDay` in `common/day.ts`. */
@Column({ nullable: true })
timeZone: string;
```

```ts
// creatine/creatine-log.entity.ts AND supplements/supplement-log.entity.ts, the same column in both
/** The person's day this was taken, YYYY-MM-DD. Null = before v3: read `loggedAt` in Asia/Dhaka. */
@Column({ type: 'text', nullable: true })
day: string;
```

```ts
// goals/goal.entity.ts. The type becomes:
export type GoalType = 'bodyweight' | 'lift' | 'consistency';
// `exerciseName`, `targetValue`, `startValue` and `achievedAt` keep their meaning. For a consistency goal, `targetValue` is perWeek × weeks. After `startValue`:

/** Catalog id for a lift goal. Null = made before v3, matched by `exerciseName`. */
@Column({ nullable: true })
exerciseId: string;

/** Reps for a lift goal. Null = made before v3: any set at the weight counts. */
@Column({ type: 'integer', nullable: true })
targetReps: number;

/** Last day that counts, YYYY-MM-DD in the person's zone. Null = made before v3, never runs out. */
@Column({ type: 'text', nullable: true })
targetDate: string;

/** Bodyweight only: 'up' | 'down' | 'hold'. Null = made before v3: worked out from start and target. */
@Column({ nullable: true })
direction: string;

/** Consistency only: training days a week, 1 to 7. */
@Column({ type: 'integer', nullable: true })
perWeek: number;

/** Consistency only: how many weeks. */
@Column({ type: 'integer', nullable: true })
weeks: number;

/** When the person gave it up. It then sits in Past goals. Null = not removed. */
@Column({ type: 'datetime', nullable: true })
removedAt: Date;
```

| Column | Written by | Read by |
|---|---|---|
| `users.timeZone` | `PATCH /users/me/time-zone` (D1) | `zoneOf` |
| `gym_sessions.timeZone` | `startSession`, `recordLift` (D1); B passes the phone's own; A's import | `sessionDay` |
| `creatine_logs.day`, `supplement_logs.day` | their services (D1) | the same services, Home |
| `goals.*` | `GoalsService` (D5) | `GoalsService` |

## New file `backend/src/moments/shown-moment.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A once-only screen this person has already seen: streak lost, freeze used, goal reached…
 *
 * Only the showing is stored. Whether something happened is worked out from the workouts, so
 * nothing here can disagree with them. The unique index is what makes it "once per person, not
 * once per phone": two phones asking together both try to insert, and one of them loses.
 */
@Entity('shown_moments')
@Index(['userId', 'key'], { unique: true })
export class ShownMoment {
  @PrimaryGeneratedColumn()
  id: number;

  /** Keep this exact name: account deletion clears tables by it. */
  @Column()
  userId: number;

  /** Names the one event, e.g. `streak_lost:2026-08-14` or `league_result:2026-W32`. */
  @Column()
  key: string;

  /** The part of the key before the colon. Read to space out nudges ("one slipping rank a week"). */
  @Column()
  kind: string;

  @CreateDateColumn()
  shownAt: Date;
}
```

## New file `backend/src/ranks/league-result.entity.ts`

```ts
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Where one person finished in one league week.
 *
 * This is the one part of ranks that is stored, and has to be: which league you are in now
 * depends on every week before, and past weeks cannot be worked out again, because LP moves
 * when somebody edits an old set, changes bodyweight or deletes their account.
 * Written once, when the week is over. Never updated.
 */
@Entity('league_results')
@Index(['userId', 'week'], { unique: true })
export class LeagueResult {
  @PrimaryGeneratedColumn()
  id: number;

  /** Keep this exact name: account deletion clears tables by it. */
  @Column()
  userId: number;

  /** ISO week, e.g. `2026-W32`. Weeks run Monday 00:00 UTC to Monday 00:00 UTC. */
  @Index()
  @Column()
  week: string;

  /** The league it was played in, an index into LEAGUES in `league-math.ts`. */
  @Column({ type: 'integer' })
  league: number;

  @Column({ type: 'integer' })
  position: number;

  /** People in the group. */
  @Column({ type: 'integer' })
  size: number;

  @Column({ type: 'integer' })
  lp: number;

  /** 'up' | 'down' | 'stay' */
  @Column()
  movement: string;

  @CreateDateColumn()
  createdAt: Date;
}
```

## Also for the Director

- `app.module.ts`: import `MomentsModule` from `./moments/moments.module` when P1-D6 merges. The two entities are found by file name.
- **This replaces a ruling.** `MEMORY.md` says leagues store nothing. That worked while "your league" was a slice of this week's table. "Moved up to Steel" (case 57) needs memory, for the reason in the file above.
- Account deletion: both tables are found by `userId`, nothing to add.
- No `day` column on workouts: `startedAt` and `timeZone` give it.

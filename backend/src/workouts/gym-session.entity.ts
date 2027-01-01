import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { WorkoutSet } from './workout-set.entity';

@Entity('gym_sessions')
@Index(['userId', 'clientId'], { unique: true })
export class GymSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ nullable: true })
  workoutPlanId: number;

  /**
   * The routine this session was started from, when it was started from one.
   *
   * Carried on the session rather than stamped straight onto the routine,
   * because the stamp is what rotates the split and a session that gets
   * discarded must not rotate anything. `completeSession` is what writes
   * `routines.lastUsedAt`, and this is how it knows which day to write it to.
   */
  @Column({ nullable: true })
  routineId: number;

  @Column({ nullable: true })
  workoutType: string;

  @CreateDateColumn()
  startedAt: Date;

  @Column({ nullable: true, type: 'datetime' })
  completedAt: Date;

  @Column({ nullable: true, type: 'text' })
  notes: string;

  /**
   * The generated plan, as JSON (`GeneratedWorkout` from `generator.ts`).
   *
   * A blob rather than rows because it is written once at session start, read
   * whole, and never queried by any of its fields — and because sql.js rewrites
   * the whole database file on flush, so a plan_exercises table would tax every
   * unrelated write. The *logged* sets are the durable record; this is the
   * prescription the user was working from, kept so a resumed session still
   * knows what was left to do.
   */
  @Column({ nullable: true, type: 'text' })
  plan: string;

  /**
   * Finish-flow fields (SPEC §5.3). `notes` above is the in-session notepad and
   * already existed in v1; this is the caption written on the way out.
   *
   * `tracked` is nullable with null meaning true, rather than `default: true`.
   * A NOT NULL column added to an existing table is the change that can make
   * SQLite rebuild `gym_sessions` under `synchronize`, and that table holds
   * every session anyone has ever logged.
   */
  @Column({ nullable: true, type: 'text' })
  caption: string;

  @Column({ nullable: true })
  tracked: boolean;

  /** 'private' | 'friends' | 'discovery'. Posts themselves land in P9. */
  @Column({ nullable: true })
  privacy: string;

  /**
   * The phone's own id for this workout: the queue entry that started it. Starting twice with one id gives
   * one workout, even after the idempotency key has expired (keys live 30 days, a queue can be older).
   * Null = started before v3, or made by the Rank Calculator. The unique index allows any number of nulls.
   */
  @Column({ nullable: true })
  clientId: string;

  /** Hide the author's bodyweight on this post. Null = hidden: an old post must not start showing it. Written by finish and PATCH /social/posts/:id, read by PostsService. */
  @Column({ nullable: true })
  hideBodyweight: boolean;

  /** The import that made this workout (`import_runs.id`). Null = logged in the app. Read by undo, and by rewards, which an imported workout does not earn. */
  @Index()
  @Column({ nullable: true })
  importId: number;

  /** The zone the person was in when this workout began. Which day a workout belongs to is read from this and `startedAt`, so flying home never moves old days. Null = before v3, Asia/Dhaka. Read it through `sessionDay` in `common/day.ts`. */
  @Column({ nullable: true })
  timeZone: string;

  @OneToMany(() => WorkoutSet, (set) => set.session, { cascade: true })
  sets: WorkoutSet[];
}

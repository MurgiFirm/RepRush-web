import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export type GoalType = 'bodyweight' | 'lift' | 'consistency';

/** A personal goal: reach a target body weight, or lift a target weight on a program exercise. */
@Entity('goals')
export class Goal {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  type: GoalType;

  @Column({ nullable: true })
  exerciseName: string; // for type 'lift'

  @Column({ type: 'real' })
  targetValue: number;

  @Column({ type: 'real', nullable: true })
  startValue: number; // metric value when the goal was created (for progress %)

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

  @Column({ nullable: true, type: 'datetime' })
  achievedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}

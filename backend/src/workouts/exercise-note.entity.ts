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

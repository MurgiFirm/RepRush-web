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

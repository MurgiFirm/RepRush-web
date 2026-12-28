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

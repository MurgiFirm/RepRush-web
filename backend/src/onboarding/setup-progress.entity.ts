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

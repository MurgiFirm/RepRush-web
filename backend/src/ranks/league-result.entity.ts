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

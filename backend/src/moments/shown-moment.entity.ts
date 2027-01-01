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

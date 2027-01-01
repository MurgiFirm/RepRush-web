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

import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Someone reported a person, a post or a comment.
 * `said` keeps the words as they were, because the author can edit or delete them before an admin looks.
 * There is no `userId` or `sessionId` column on purpose: the sweeps in UsersService delete by those names, and a report must outlive the post it is about.
 */
@Entity('reports')
@Index(['reporterId', 'kind', 'targetId'], { unique: true })
export class Report {
  @PrimaryGeneratedColumn()
  id: number;

  /** Null once the reporter's account is deleted. */
  @Column({ nullable: true })
  reporterId: number;

  /** 'person' | 'post' | 'comment' */
  @Column()
  kind: string;

  /** User id, session id or comment id, by `kind`. */
  @Column()
  targetId: number;

  /** Whose person, post or comment it is. */
  @Index()
  @Column()
  subjectUserId: number;

  /** One of REPORT_REASONS in reports.service.ts. */
  @Column()
  reason: string;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({ type: 'text', nullable: true })
  said: string;

  /** 'new' | 'looking' | 'fixed'. Null reads as 'new'. */
  @Column({ nullable: true })
  status: string;

  /** When an admin took the content down. */
  @Column({ nullable: true, type: 'datetime' })
  removedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}

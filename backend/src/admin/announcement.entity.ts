import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A message from an admin to everyone. Shown in Notifications as type `news` (E reads it there),
 * and pushed to people who switched `notifyNews` on.
 */
@Entity('announcements')
export class Announcement {
  @PrimaryGeneratedColumn()
  id: number;

  /** Who sent it. Null once that account is deleted. */
  @Column({ nullable: true })
  authorUserId: number;

  @Column()
  title: string;

  @Column({ type: 'text' })
  body: string;

  /** A path inside the app, or null for none. */
  @Column({ nullable: true })
  href: string;

  /** Taken back by an admin. Null = showing. */
  @Column({ type: 'datetime', nullable: true })
  removedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}

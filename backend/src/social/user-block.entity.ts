import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One row per block, in the direction it was made. It hides both people from each other.
 * Its own table, not a friendship status: a block outlives the friendship it ends, and each side can block the other.
 * Read only through PeopleService, so no query can forget it.
 */
@Entity('user_blocks')
@Index(['userId', 'blockedUserId'], { unique: true })
export class UserBlock {
  @PrimaryGeneratedColumn()
  id: number;

  /** Who blocked. */
  @Column()
  userId: number;

  @Index()
  @Column()
  blockedUserId: number;

  @CreateDateColumn()
  createdAt: Date;
}

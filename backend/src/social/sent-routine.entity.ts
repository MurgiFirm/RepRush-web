import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * A routine one friend sent another. `exercises` is a copy made when it was sent, because the sender may change or delete theirs before it is opened.
 */
@Entity('sent_routines')
export class SentRoutine {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  fromUserId: number;

  /** Who received it. */
  @Index()
  @Column()
  userId: number;

  @Column()
  name: string;

  /** JSON, the shape of `routines.exercises`, without weights and notes. Own exercises carry `custom: { name, primaryMuscle, equipment, mechanic }`. */
  @Column({ type: 'text' })
  exercises: string;

  /** Null = waiting, 'added', 'declined'. */
  @Column({ nullable: true })
  state: string;

  @CreateDateColumn()
  createdAt: Date;
}

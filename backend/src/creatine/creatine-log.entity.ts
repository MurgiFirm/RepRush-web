import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('creatine_logs')
export class CreatineLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'real' })
  amountGrams: number;

  @Column({ nullable: true })
  note: string;

  @CreateDateColumn()
  loggedAt: Date;

  /** The person's day this was taken, YYYY-MM-DD. Null = before v3: read `loggedAt` in Asia/Dhaka. */
  @Column({ type: 'text', nullable: true })
  day: string;
}

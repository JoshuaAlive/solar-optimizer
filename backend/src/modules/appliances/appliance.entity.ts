import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('appliances')
export class Appliance {
  @PrimaryGeneratedColumn()
  applianceId: number;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'int' })
  powerRatingWatts: number;

  @Column({ type: 'varchar', length: 50 })
  priorityLevel: string;

  @Column({ type: 'boolean', default: true })
  isDeferrable: boolean;

  @ManyToOne(() => User, (user) => user.appliances)
  @JoinColumn({ name: 'userId' })
  user: User;
}

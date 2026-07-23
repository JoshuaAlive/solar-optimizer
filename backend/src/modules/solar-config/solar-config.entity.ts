import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('solar_configs')
export class SolarConfig {
  @PrimaryGeneratedColumn()
  configId: number;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'int' })
  panelWattage: number;

  @Column({ type: 'int' })
  batteryCapacityKwh: number;

  @Column({ type: 'float' })
  latitude: number;

  @Column({ type: 'float' })
  longitude: number;

  @Column({ type: 'varchar', length: 100 })
  city: string;

  @ManyToOne(() => User, (user) => user.solarConfig)
  @JoinColumn({ name: 'userId' })
  user: User;
}

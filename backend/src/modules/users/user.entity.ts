import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  OneToMany,
} from 'typeorm';
import { SolarConfig } from '../solar-config/solar-config.entity';
import { Appliance } from '../appliances/appliance.entity';
import { ForecastRecord } from '../forecasts/forecast-record.entity';
import { Notification } from '../notifications/notification.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  userId: number;

  @Column({ type: 'varchar', length: 255 })
  fullName: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'float', default: 0 })
  electricityTariffNaira: number;

  @CreateDateColumn()
  createdAt: Date;

  @OneToOne(() => SolarConfig, (config) => config.user)
  solarConfig: SolarConfig;

  @OneToMany(() => Appliance, (appliance) => appliance.user)
  appliances: Appliance[];

  @OneToMany(() => ForecastRecord, (forecast) => forecast.user)
  forecasts: ForecastRecord[];

  @OneToMany(() => Notification, (notification) => notification.user)
  notifications: Notification[];
}

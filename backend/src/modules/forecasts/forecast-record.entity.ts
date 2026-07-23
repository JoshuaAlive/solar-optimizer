import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { User } from '../users/user.entity';
import { ScheduleRecord } from './schedule-record.entity';

@Entity('forecast_records')
export class ForecastRecord {
  @PrimaryGeneratedColumn()
  forecastId: number;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'date' })
  forecastDate: string;

  @Column({ type: 'simple-json' })
  hourlyData: any;

  @Column({ type: 'float', default: 0 })
  totalSolarKwh: number;

  @Column({ type: 'float', default: 0 })
  totalLoadKwh: number;

  @Column({ type: 'float', default: 0 })
  totalSavingsNaira: number;

  @ManyToOne(() => User, (user) => user.forecasts)
  @JoinColumn({ name: 'userId' })
  user: User;

  @OneToMany(() => ScheduleRecord, (schedule) => schedule.forecast)
  schedules: ScheduleRecord[];
}

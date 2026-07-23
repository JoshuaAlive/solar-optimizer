import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ForecastRecord } from './forecast-record.entity';
import { Appliance } from '../appliances/appliance.entity';

@Entity('schedule_records')
export class ScheduleRecord {
  @PrimaryGeneratedColumn()
  scheduleId: number;

  @Column({ type: 'int' })
  forecastId: number;

  @Column({ type: 'int' })
  applianceId: number;

  @Column({ type: 'int' })
  hour: number;

  @Column({ type: 'varchar', length: 20 })
  powerSource: string;

  @Column({ type: 'boolean', default: true })
  isAiDecision: boolean;

  @Column({ type: 'boolean', default: false })
  isOverriddenByUser: boolean;

  @ManyToOne(() => ForecastRecord, (forecast) => forecast.schedules)
  @JoinColumn({ name: 'forecastId' })
  forecast: ForecastRecord;

  @ManyToOne(() => Appliance)
  @JoinColumn({ name: 'applianceId' })
  appliance: Appliance;
}

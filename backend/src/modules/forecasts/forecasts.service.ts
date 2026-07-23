import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ForecastRecord } from './forecast-record.entity';
import { ScheduleRecord } from './schedule-record.entity';

@Injectable()
export class ForecastsService {
  constructor(
    @InjectRepository(ForecastRecord)
    private readonly forecastRepository: Repository<ForecastRecord>,
    @InjectRepository(ScheduleRecord)
    private readonly scheduleRepository: Repository<ScheduleRecord>,
  ) {}

  async findByUserId(userId: number): Promise<ForecastRecord[]> {
    return this.forecastRepository.find({
      where: { userId },
      order: { forecastDate: 'DESC' },
    });
  }

  async findById(forecastId: number): Promise<ForecastRecord | null> {
    return this.forecastRepository.findOne({ where: { forecastId } });
  }

  async getSchedule(forecastId: number): Promise<ScheduleRecord[]> {
    return this.scheduleRepository.find({
      where: { forecastId },
      relations: ['appliance'],
    });
  }

  async overrideSchedule(scheduleId: number, newSource: string): Promise<ScheduleRecord> {
    const entry = await this.scheduleRepository.findOne({
      where: { scheduleId },
    });
    if (!entry) {
      throw new NotFoundException('Schedule entry not found');
    }
    entry.powerSource = newSource;
    entry.isOverriddenByUser = true;
    return this.scheduleRepository.save(entry);
  }
}

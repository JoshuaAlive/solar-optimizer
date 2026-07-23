import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ForecastRecord } from './forecast-record.entity';
import { ScheduleRecord } from './schedule-record.entity';
import { ForecastsService } from './forecasts.service';
import { ForecastsController } from './forecasts.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ForecastRecord, ScheduleRecord])],
  controllers: [ForecastsController],
  providers: [ForecastsService],
})
export class ForecastsModule {}

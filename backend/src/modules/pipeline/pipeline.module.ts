import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PipelineController } from './pipeline.controller';
import { PipelineService } from './pipeline.service';
import { SolarConfigModule } from '../solar-config/solar-config.module';
import { AppliancesModule } from '../appliances/appliances.module';
import { UsersModule } from '../users/users.module';
import { ForecastRecord } from '../forecasts/forecast-record.entity';
import { ScheduleRecord } from '../forecasts/schedule-record.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ForecastRecord, ScheduleRecord]),
    SolarConfigModule,
    AppliancesModule,
    UsersModule,
  ],
  controllers: [PipelineController],
  providers: [PipelineService],
})
export class PipelineModule {}

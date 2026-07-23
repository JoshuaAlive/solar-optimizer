import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SolarConfigModule } from './modules/solar-config/solar-config.module';
import { AppliancesModule } from './modules/appliances/appliances.module';
import { PipelineModule } from './modules/pipeline/pipeline.module';
import { ForecastsModule } from './modules/forecasts/forecasts.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { User } from './modules/users/user.entity';
import { SolarConfig } from './modules/solar-config/solar-config.entity';
import { Appliance } from './modules/appliances/appliance.entity';
import { ForecastRecord } from './modules/forecasts/forecast-record.entity';
import { ScheduleRecord } from './modules/forecasts/schedule-record.entity';
import { Notification } from './modules/notifications/notification.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'data/solar-optimizer.db',
      entities: [
        User,
        SolarConfig,
        Appliance,
        ForecastRecord,
        ScheduleRecord,
        Notification,
      ],
      synchronize: true,
    }),
    AuthModule,
    UsersModule,
    SolarConfigModule,
    AppliancesModule,
    PipelineModule,
    ForecastsModule,
    NotificationsModule,
  ],
})
export class AppModule {}

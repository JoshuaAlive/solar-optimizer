import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SolarConfig } from './solar-config.entity';
import { SolarConfigService } from './solar-config.service';
import { SolarConfigController } from './solar-config.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SolarConfig])],
  controllers: [SolarConfigController],
  providers: [SolarConfigService],
  exports: [SolarConfigService],
})
export class SolarConfigModule {}

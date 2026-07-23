import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Appliance } from './appliance.entity';
import { AppliancesService } from './appliances.service';
import { AppliancesController } from './appliances.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Appliance])],
  controllers: [AppliancesController],
  providers: [AppliancesService],
  exports: [AppliancesService],
})
export class AppliancesModule {}

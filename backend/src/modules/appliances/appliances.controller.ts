import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { AppliancesService } from './appliances.service';
import { CreateApplianceDto } from './dto/create-appliance.dto';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('api/appliances')
export class AppliancesController {
  constructor(private readonly appliancesService: AppliancesService) {}

  @Get()
  async getAppliances(@CurrentUser() user: { userId: number }) {
    const appliances = await this.appliancesService.findByUserId(user.userId);
    return { data: appliances };
  }

  @Post()
  async createAppliance(
    @CurrentUser() user: { userId: number },
    @Body() dto: CreateApplianceDto,
  ) {
    const appliance = await this.appliancesService.create(user.userId, dto);
    return { data: appliance };
  }

  @Delete(':id')
  async deleteAppliance(
    @CurrentUser() user: { userId: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.appliancesService.delete(user.userId, id);
    return { data: null };
  }
}

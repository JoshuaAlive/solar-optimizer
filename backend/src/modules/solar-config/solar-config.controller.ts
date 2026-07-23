import {
  Controller,
  Get,
  Put,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SolarConfigService } from './solar-config.service';
import { CreateSolarConfigDto } from './dto/create-solar-config.dto';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('api/solar-config')
export class SolarConfigController {
  constructor(private readonly configService: SolarConfigService) {}

  @Get()
  async getConfig(@CurrentUser() user: { userId: number }) {
    const config = await this.configService.findByUserId(user.userId);
    return { data: config ?? null };
  }

  @Put()
  @HttpCode(HttpStatus.OK)
  async upsertConfig(
    @CurrentUser() user: { userId: number },
    @Body() dto: CreateSolarConfigDto,
  ) {
    const config = await this.configService.upsert(user.userId, dto);
    return { data: config };
  }
}

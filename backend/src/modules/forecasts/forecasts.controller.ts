import {
  Controller,
  Get,
  Param,
  Patch,
  Body,
  ParseIntPipe,
  NotFoundException,
} from '@nestjs/common';
import { ForecastsService } from './forecasts.service';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('api/forecasts')
export class ForecastsController {
  constructor(private readonly forecastsService: ForecastsService) {}

  @Get()
  async getForecasts(@CurrentUser() user: { userId: number }) {
    const forecasts = await this.forecastsService.findByUserId(user.userId);
    return { data: forecasts };
  }

  @Get(':id')
  async getForecastDetail(
    @CurrentUser() user: { userId: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    const forecast = await this.forecastsService.findById(id);
    if (!forecast) {
      throw new NotFoundException('Forecast not found');
    }
    const schedule = await this.forecastsService.getSchedule(id);
    return { data: { ...forecast, schedule } };
  }

  @Patch('schedule/:id')
  async overrideSchedule(
    @Param('id', ParseIntPipe) id: number,
    @Body('powerSource') powerSource: string,
  ) {
    if (!['solar', 'battery', 'grid', 'off'].includes(powerSource)) {
      throw new NotFoundException('Invalid power source');
    }
    const updated = await this.forecastsService.overrideSchedule(id, powerSource);
    return { data: updated };
  }
}

import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import axios from 'axios';
import { SolarConfigService } from '../solar-config/solar-config.service';
import { AppliancesService } from '../appliances/appliances.service';
import { UsersService } from '../users/users.service';
import { ForecastRecord } from '../forecasts/forecast-record.entity';
import { ScheduleRecord } from '../forecasts/schedule-record.entity';

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);
  private readonly pythonEngineUrl =
    process.env.PYTHON_ENGINE_URL || 'http://localhost:8000';

  constructor(
    private readonly solarConfigService: SolarConfigService,
    private readonly appliancesService: AppliancesService,
    private readonly usersService: UsersService,
    @InjectRepository(ForecastRecord)
    private readonly forecastRepository: Repository<ForecastRecord>,
    @InjectRepository(ScheduleRecord)
    private readonly scheduleRepository: Repository<ScheduleRecord>,
  ) {}

  async run(userId: number) {
    // 1. Gather user data
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new InternalServerErrorException('User not found');
    }

    const config = await this.solarConfigService.findByUserId(userId);
    if (!config) {
      throw new InternalServerErrorException(
        'Solar configuration not set. Please save your solar config first.',
      );
    }

    const appliances = await this.appliancesService.findByUserId(userId);
    if (appliances.length === 0) {
      throw new InternalServerErrorException(
        'No appliances registered. Please add appliances first.',
      );
    }

    // 2. Build request payload for the Python engine
    const payload = {
      user_id: userId,
      city: config.city,
      latitude: config.latitude,
      longitude: config.longitude,
      panel_wattage: config.panelWattage,
      battery_capacity_kwh: config.batteryCapacityKwh,
      electricity_tariff_naira: user.electricityTariffNaira,
      appliances: appliances.map((a) => ({
        appliance_id: a.applianceId,
        name: a.name,
        power_rating_watts: a.powerRatingWatts,
        priority_level: a.priorityLevel,
        is_deferrable: a.isDeferrable,
      })),
    };

    // 3. Call the Python ML engine
    this.logger.log('Sending request to Python ML engine...');
    let pipelineResult: any;
    try {
      const response = await axios.post(
        `${this.pythonEngineUrl}/run-pipeline`,
        payload,
        { timeout: 120_000 },
      );
      pipelineResult = response.data;
    } catch (error) {
      this.logger.error(
        `Python engine request failed: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to run the ML pipeline. Is the Python engine running on port 8000?',
      );
    }

    // 4. Save the forecast record
    const forecast = this.forecastRepository.create({
      userId,
      forecastDate: pipelineResult.forecast_date || new Date().toISOString().split('T')[0],
      hourlyData: pipelineResult.hourly_data || [],
      totalSolarKwh: pipelineResult.total_solar_kwh ?? 0,
      totalLoadKwh: pipelineResult.total_load_kwh ?? 0,
      totalSavingsNaira: pipelineResult.total_savings_naira ?? 0,
    });
    const savedForecast = await this.forecastRepository.save(forecast);

    // 5. Save schedule records
    if (pipelineResult.schedule && Array.isArray(pipelineResult.schedule)) {
      const scheduleRecords = pipelineResult.schedule.map((entry: any) =>
        this.scheduleRepository.create({
          forecastId: savedForecast.forecastId,
          applianceId: entry.appliance_id,
          hour: entry.hour,
          powerSource: entry.power_source,
          isAiDecision: entry.is_ai_decision ?? true,
          isOverriddenByUser: false,
        }),
      );
      await this.scheduleRepository.save(scheduleRecords);
    }

    // 6. Return the result
    return {
      forecast: savedForecast,
      schedule: pipelineResult.schedule || [],
    };
  }
}

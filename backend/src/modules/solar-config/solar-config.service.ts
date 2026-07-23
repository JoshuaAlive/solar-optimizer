import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SolarConfig } from './solar-config.entity';
import { CreateSolarConfigDto } from './dto/create-solar-config.dto';

@Injectable()
export class SolarConfigService {
  constructor(
    @InjectRepository(SolarConfig)
    private readonly configRepository: Repository<SolarConfig>,
  ) {}

  async findByUserId(userId: number): Promise<SolarConfig | null> {
    return this.configRepository.findOne({ where: { userId } });
  }

  async upsert(userId: number, dto: CreateSolarConfigDto): Promise<SolarConfig> {
    const existing = await this.findByUserId(userId);
    if (existing) {
      await this.configRepository.update({ userId }, dto);
      return { ...existing, ...dto };
    }
    const config = this.configRepository.create({ userId, ...dto });
    return this.configRepository.save(config);
  }
}

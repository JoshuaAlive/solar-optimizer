import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Appliance } from './appliance.entity';
import { CreateApplianceDto } from './dto/create-appliance.dto';

@Injectable()
export class AppliancesService {
  constructor(
    @InjectRepository(Appliance)
    private readonly applianceRepository: Repository<Appliance>,
  ) {}

  async findByUserId(userId: number): Promise<Appliance[]> {
    return this.applianceRepository.find({ where: { userId } });
  }

  async findById(applianceId: number): Promise<Appliance | null> {
    return this.applianceRepository.findOne({ where: { applianceId } });
  }

  async create(userId: number, dto: CreateApplianceDto): Promise<Appliance> {
    const appliance = this.applianceRepository.create({ userId, ...dto });
    return this.applianceRepository.save(appliance);
  }

  async delete(userId: number, applianceId: number): Promise<void> {
    const appliance = await this.applianceRepository.findOne({
      where: { applianceId, userId },
    });
    if (!appliance) {
      throw new NotFoundException('Appliance not found');
    }
    await this.applianceRepository.delete({ applianceId });
  }
}

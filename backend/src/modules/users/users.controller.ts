import { Controller, Put, Body, Get } from '@nestjs/common';
import { UsersService } from './users.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { IsNumber, Min } from 'class-validator';

class UpdateTariffDto {
  @IsNumber()
  @Min(0)
  electricityTariffNaira: number;
}

@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  async getProfile(@CurrentUser() user: { userId: number }) {
    const profile = await this.usersService.findById(user.userId);
    return {
      data: {
        userId: profile?.userId,
        fullName: profile?.fullName,
        email: profile?.email,
        electricityTariffNaira: profile?.electricityTariffNaira,
      },
    };
  }

  @Put('tariff')
  async updateTariff(
    @CurrentUser() user: { userId: number },
    @Body() dto: UpdateTariffDto,
  ) {
    await this.usersService.update(user.userId, {
      electricityTariffNaira: dto.electricityTariffNaira,
    });
    return { data: { electricityTariffNaira: dto.electricityTariffNaira } };
  }
}

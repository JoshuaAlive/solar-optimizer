import { IsNumber, IsString, Min, Max, IsOptional } from 'class-validator';

export class CreateSolarConfigDto {
  @IsNumber()
  @Min(100)
  panelWattage: number;

  @IsNumber()
  @Min(1)
  batteryCapacityKwh: number;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsString()
  city: string;
}

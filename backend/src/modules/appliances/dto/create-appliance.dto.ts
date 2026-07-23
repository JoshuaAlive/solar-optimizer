import { IsString, IsNumber, IsBoolean, IsEnum, Min } from 'class-validator';

export enum PriorityLevel {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

export class CreateApplianceDto {
  @IsString()
  name: string;

  @IsNumber()
  @Min(1)
  powerRatingWatts: number;

  @IsEnum(PriorityLevel)
  priorityLevel: string;

  @IsBoolean()
  isDeferrable: boolean;
}

import { IsNumber, IsOptional } from 'class-validator';

export class RunPipelineDto {
  @IsOptional()
  @IsNumber()
  overrideTariffNaira?: number;
}

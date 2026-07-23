import { IsString, IsEmail, MinLength, IsOptional, IsNumber, Min } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  fullName: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  electricityTariffNaira?: number;
}

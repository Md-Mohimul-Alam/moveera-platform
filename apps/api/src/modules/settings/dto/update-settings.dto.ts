import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CompanyProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logo?: string;
}

export class PricingDefaultsDto {
  @IsOptional()
  @IsIn(['BDT', 'USD', 'CNY'])
  currency?: 'BDT' | 'USD' | 'CNY';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(365)
  quotationValidityDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  defaultShippingCharge?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  defaultDiscountPercentage?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  defaultTaxPercentage?: number;
}

export class UpdateSettingsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => CompanyProfileDto)
  company?: CompanyProfileDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => PricingDefaultsDto)
  pricing?: PricingDefaultsDto;

  @IsOptional()
  @IsBoolean()
  allowStaffShipmentStatusUpdates?: boolean;

  @IsOptional()
  @IsBoolean()
  requireShipmentStatusNoteForExceptions?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  internalOperationalNotice?: string;
}

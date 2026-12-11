
import {
  IsEmail,
  IsEnum,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import type { ShipmentStatus } from '@moveera/shared';

export class UpdateShipmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  senderName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  senderPhone?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  senderEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  receiverName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  receiverPhone?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  receiverEmail?: string;

  @IsOptional()
  @IsMongoId()
  originBranchId?: string;

  @IsOptional()
  @IsMongoId()
  destinationBranchId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  packageDescription?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100000)
  weightKg?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  declaredValue?: number;

  @IsOptional()
  @IsEnum([
    'QUOTATION_REQUESTED',
    'QUOTATION_PREPARED',
    'ORDER_CONFIRMED',
    'RECEIVED_AT_CHINA_WAREHOUSE',
    'PROCESSING',
    'IN_TRANSIT',
    'ARRIVED_IN_BANGLADESH',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED',
    'DELAYED',
    'RETURNED',
    'HELD',
    'FAILED_DELIVERY',
  ])
  status?: ShipmentStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  internalNotes?: string;

  @IsOptional()
  @IsMongoId()
  assignedTo?: string;
}

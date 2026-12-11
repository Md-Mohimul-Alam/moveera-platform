
import {
  IsEmail,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateShipmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  senderName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  senderPhone: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  senderEmail?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  receiverName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  receiverPhone: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  receiverEmail?: string;

  @IsMongoId()
  originBranchId: string;

  @IsMongoId()
  destinationBranchId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  packageDescription: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100000)
  weightKg: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  declaredValue?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  internalNotes?: string;
}

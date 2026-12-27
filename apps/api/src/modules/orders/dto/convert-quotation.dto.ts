
import {
  IsEmail,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ConvertQuotationDto {
  @IsMongoId()
  quotationId: string;

  @IsMongoId()
  destinationBranchId: string;

  @IsString()
  @MaxLength(30)
  senderPhone: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  senderEmail?: string;

  @IsNumber()
  @Min(0.01)
  @Max(100000)
  weightKg: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

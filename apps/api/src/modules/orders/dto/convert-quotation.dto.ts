import {
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class ConvertQuotationDto {
  @IsMongoId()
  quotationId: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

import {
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { QUOTE_INQUIRY_STATUSES } from '../schemas/quote-inquiry.schema';

export class UpdateQuoteInquiryDto {
  @IsOptional()
  @IsIn([...QUOTE_INQUIRY_STATUSES])
  status?: (typeof QUOTE_INQUIRY_STATUSES)[number];

  @IsOptional()
  @IsMongoId()
  assignedBranchId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  internalNote?: string;
}

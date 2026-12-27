import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateQuoteInquiryDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  origin: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  destination: string;

  @IsIn(['Air', 'Sea', 'Domestic', 'Not Sure'])
  shippingMethod: 'Air' | 'Sea' | 'Domestic' | 'Not Sure';

  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  productDescription: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  weight?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  additionalInfo?: string;
}

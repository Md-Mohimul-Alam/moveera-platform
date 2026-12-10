import {
  IsArray,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsMongoId,
  MaxLength,
  MinLength,
} from 'class-validator';

import type { UserRole } from '@moveera/shared';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;

  @IsEnum(['ADMIN_OWNER', 'BRANCH_MANAGER', 'STAFF'])
  role: UserRole;

  @IsOptional()
  @IsArray()
  @IsMongoId({ each: true })
  branchIds?: string[];
}

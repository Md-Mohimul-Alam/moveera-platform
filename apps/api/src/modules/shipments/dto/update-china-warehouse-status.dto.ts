
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

import type { ChinaWarehouseStatus } from '@moveera/shared';

export class UpdateChinaWarehouseStatusDto {
  @IsIn([
    'RECEIVED',
    'INSPECTION',
    'READY_FOR_DISPATCH',
    'DISPATCHED',
  ])
  status: Exclude<ChinaWarehouseStatus, 'EXPECTED'>;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note: string;
}

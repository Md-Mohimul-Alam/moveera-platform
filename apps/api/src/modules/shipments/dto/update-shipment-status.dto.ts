
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import type { ShipmentStatus } from '@moveera/shared';

const SHIPMENT_STATUSES: ShipmentStatus[] = [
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
];

export class UpdateShipmentStatusDto {
  @IsIn(SHIPMENT_STATUSES)
  status: ShipmentStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}


import { Injectable } from '@nestjs/common';
import type { UserRole, ShipmentStatus } from '@moveera/shared';

@Injectable()
export class AppService {
  private readonly defaultRole: UserRole = 'ADMIN_OWNER';
  private readonly defaultShipmentStatus: ShipmentStatus = 'QUOTATION_REQUESTED';

  getHello(): string {
    return `MOVEERA API is running. Role: ${this.defaultRole}, Status: ${this.defaultShipmentStatus}`;
  }
}

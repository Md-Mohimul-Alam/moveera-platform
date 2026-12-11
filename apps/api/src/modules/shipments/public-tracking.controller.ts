import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';

import { ShipmentsService } from './shipments.service';

@Controller('shipments')
export class PublicTrackingController {
  constructor(
    private readonly shipmentsService: ShipmentsService,
  ) {}

  @Get('track/:trackingNumber')
  async track(
    @Param('trackingNumber') trackingNumber: string,
  ) {
    const shipment =
      await this.shipmentsService.trackPublic(trackingNumber);

    return {
      success: true,
      data: shipment,
    };
  }
}

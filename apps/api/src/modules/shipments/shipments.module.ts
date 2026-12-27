
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ShipmentsController } from './shipments.controller';
import { PublicTrackingController } from './public-tracking.controller';
import { ShipmentsService } from './shipments.service';

import {
  Shipment,
  ShipmentSchema,
} from './schemas/shipment.schema';

import { BranchesModule } from '../branches/branches.module';
import { UsersModule } from '../users/users.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Shipment.name,
        schema: ShipmentSchema,
      },
    ]),
    BranchesModule,
    UsersModule,
    SettingsModule,
  ],
  controllers: [
    ShipmentsController,
    PublicTrackingController,
  ],
  providers: [ShipmentsService],
  exports: [ShipmentsService],
})
export class ShipmentsModule {}

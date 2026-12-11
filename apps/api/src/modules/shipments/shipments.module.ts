
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ShipmentsController } from './shipments.controller';
import { ShipmentsService } from './shipments.service';
import {
  Shipment,
  ShipmentSchema,
} from './schemas/shipment.schema';

import { BranchesModule } from '../branches/branches.module';
import { UsersModule } from '../users/users.module';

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
  ],
  controllers: [ShipmentsController],
  providers: [ShipmentsService],
  exports: [ShipmentsService],
})
export class ShipmentsModule {}

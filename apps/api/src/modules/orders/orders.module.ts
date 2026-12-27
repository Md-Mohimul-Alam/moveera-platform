
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  Order,
  OrderSchema,
} from './schemas/order.schema';

import {
  Quotation,
  QuotationSchema,
} from '../quotations/schemas/quotation.schema';

import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

import { UsersModule } from '../users/users.module';
import { ShipmentsModule } from '../shipments/shipments.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Order.name,
        schema: OrderSchema,
      },
      {
        name: Quotation.name,
        schema: QuotationSchema,
      },
    ]),
    UsersModule,
    ShipmentsModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}

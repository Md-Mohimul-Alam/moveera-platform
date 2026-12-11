
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  Quotation,
  QuotationSchema,
} from './schemas/quotation.schema';

import { QuotationsController } from './quotations.controller';
import { QuotationsService } from './quotations.service';

import { BranchesModule } from '../branches/branches.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Quotation.name,
        schema: QuotationSchema,
      },
    ]),
    BranchesModule,
    UsersModule,
  ],
  controllers: [QuotationsController],
  providers: [QuotationsService],
  exports: [QuotationsService],
})
export class QuotationsModule {}

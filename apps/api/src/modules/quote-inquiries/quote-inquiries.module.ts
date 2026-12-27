import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  QuoteInquiry,
  QuoteInquirySchema,
} from './schemas/quote-inquiry.schema';

import { QuoteInquiriesController } from './quote-inquiries.controller';
import { QuoteInquiriesService } from './quote-inquiries.service';

import { BranchesModule } from '../branches/branches.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: QuoteInquiry.name,
        schema: QuoteInquirySchema,
      },
    ]),
    BranchesModule,
    UsersModule,
  ],
  controllers: [QuoteInquiriesController],
  providers: [QuoteInquiriesService],
  exports: [QuoteInquiriesService],
})
export class QuoteInquiriesModule {}

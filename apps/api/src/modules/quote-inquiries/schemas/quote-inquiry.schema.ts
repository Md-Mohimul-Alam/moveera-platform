import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type QuoteInquiryDocument = HydratedDocument<QuoteInquiry>;

export const QUOTE_INQUIRY_STATUSES = [
  'NEW',
  'REVIEWING',
  'CONTACTED',
  'CONVERTED',
  'CLOSED',
] as const;

export type QuoteInquiryStatus =
  (typeof QUOTE_INQUIRY_STATUSES)[number];

@Schema({
  timestamps: true,
  collection: 'quote_inquiries',
})
export class QuoteInquiry {
  @Prop({
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true,
  })
  inquiryNumber: string;

  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @Prop({ required: true, trim: true, lowercase: true, maxlength: 254 })
  email: string;

  @Prop({ required: true, trim: true, maxlength: 30 })
  phone: string;

  @Prop({ required: true, trim: true, maxlength: 150 })
  origin: string;

  @Prop({ required: true, trim: true, maxlength: 150 })
  destination: string;

  @Prop({
    required: true,
    enum: ['Air', 'Sea', 'Domestic', 'Not Sure'],
  })
  shippingMethod: string;

  @Prop({ required: true, trim: true, maxlength: 3000 })
  productDescription: string;

  @Prop({ trim: true, maxlength: 100 })
  weight?: string;

  @Prop({ trim: true, maxlength: 500 })
  additionalInfo?: string;

  @Prop({
    type: String,
    enum: QUOTE_INQUIRY_STATUSES,
    default: 'NEW',
    index: true,
  })
  status: QuoteInquiryStatus;

  @Prop({
    type: Types.ObjectId,
    ref: 'Branch',
    default: null,
    index: true,
  })
  assignedBranchId?: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    default: null,
  })
  assignedBy?: Types.ObjectId | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'Quotation',
    default: null,
  })
  quotationId?: Types.ObjectId | null;

  @Prop({ trim: true, maxlength: 1000 })
  internalNote?: string;
}

export const QuoteInquirySchema =
  SchemaFactory.createForClass(QuoteInquiry);

QuoteInquirySchema.index({ status: 1, createdAt: -1 });
QuoteInquirySchema.index({ assignedBranchId: 1, createdAt: -1 });

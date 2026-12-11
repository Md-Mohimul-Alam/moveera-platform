import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type QuotationDocument = HydratedDocument<Quotation>;

export const QUOTATION_STATUSES = [
  'DRAFT',
  'SENT',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CONVERTED',
] as const;

export type QuotationStatus =
  (typeof QUOTATION_STATUSES)[number];

@Schema({ _id: false })
export class QuotationCustomer {
  @Prop({ required: true, trim: true, maxlength: 120 })
  name: string;

  @Prop({ trim: true, lowercase: true, maxlength: 160 })
  email?: string;

  @Prop({ required: true, trim: true, maxlength: 30 })
  phone: string;

  @Prop({ trim: true, maxlength: 120 })
  company?: string;

  @Prop({ trim: true, maxlength: 500 })
  address?: string;
}

const QuotationCustomerSchema =
  SchemaFactory.createForClass(QuotationCustomer);

@Schema({ _id: false })
export class QuotationItem {
  @Prop({ required: true, trim: true, maxlength: 160 })
  description: string;

  @Prop({ required: true, min: 0.001 })
  quantity: number;

  @Prop({ required: true, min: 0 })
  unitPrice: number;

  @Prop({ required: true, min: 0 })
  amount: number;
}

const QuotationItemSchema =
  SchemaFactory.createForClass(QuotationItem);

@Schema({
  timestamps: true,
  collection: 'quotations',
})
export class Quotation {
  @Prop({
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true,
  })
  quotationNumber: string;

  @Prop({
    type: QuotationCustomerSchema,
    required: true,
  })
  customer: QuotationCustomer;

  @Prop({
    type: Types.ObjectId,
    ref: 'Branch',
    required: true,
    index: true,
  })
  branchId: Types.ObjectId;

  @Prop({
    type: [QuotationItemSchema],
    required: true,
    validate: {
      validator: (items: QuotationItem[]) =>
        Array.isArray(items) && items.length > 0,
      message: 'At least one quotation item is required',
    },
  })
  items: QuotationItem[];

  @Prop({
    required: true,
    trim: true,
    uppercase: true,
    default: 'BDT',
    maxlength: 3,
  })
  currency: string;

  @Prop({ required: true, min: 0, default: 0 })
  subtotal: number;

  @Prop({ required: true, min: 0, default: 0 })
  discount: number;

  @Prop({ required: true, min: 0, default: 0 })
  tax: number;

  @Prop({ required: true, min: 0, default: 0 })
  shipping: number;

  @Prop({ required: true, min: 0, default: 0 })
  total: number;

  @Prop({ required: true, default: 14, min: 1, max: 365 })
  validityDays: number;

  @Prop({ required: true })
  validUntil: Date;

  @Prop({
    type: String,
    enum: QUOTATION_STATUSES,
    default: 'DRAFT',
    index: true,
  })
  status: QuotationStatus;

  @Prop({ trim: true, maxlength: 2000 })
  notes?: string;

  @Prop({ trim: true, maxlength: 2000 })
  terms?: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
  })
  updatedBy?: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Order',
  })
  orderId?: Types.ObjectId;

  @Prop({ default: null })
  convertedAt?: Date;
}

export const QuotationSchema =
  SchemaFactory.createForClass(Quotation);

QuotationSchema.index({ branchId: 1, createdAt: -1 });
QuotationSchema.index({ status: 1, validUntil: 1 });
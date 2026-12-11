import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type OrderDocument = HydratedDocument<Order>;

export const ORDER_STATUSES = [
  'CONFIRMED',
  'PROCESSING',
  'COMPLETED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

@Schema({ _id: false })
export class OrderCustomer {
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

const OrderCustomerSchema =
  SchemaFactory.createForClass(OrderCustomer);

@Schema({ _id: false })
export class OrderItem {
  @Prop({ required: true, trim: true, maxlength: 160 })
  description: string;

  @Prop({ required: true, min: 0.001 })
  quantity: number;

  @Prop({ required: true, min: 0 })
  unitPrice: number;

  @Prop({ required: true, min: 0 })
  amount: number;
}

const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({
  timestamps: true,
  collection: 'orders',
})
export class Order {
  @Prop({
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true,
  })
  orderNumber: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'Quotation',
    required: true,
    unique: true,
  })
  quotationId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Branch',
    required: true,
    index: true,
  })
  branchId: Types.ObjectId;

  @Prop({ type: OrderCustomerSchema, required: true })
  customer: OrderCustomer;

  @Prop({ type: [OrderItemSchema], required: true })
  items: OrderItem[];

  @Prop({ required: true, uppercase: true, default: 'BDT' })
  currency: string;

  @Prop({ required: true, min: 0 })
  subtotal: number;

  @Prop({ required: true, min: 0, default: 0 })
  discount: number;

  @Prop({ required: true, min: 0, default: 0 })
  tax: number;

  @Prop({ required: true, min: 0, default: 0 })
  shipping: number;

  @Prop({ required: true, min: 0 })
  total: number;

  @Prop({
    type: String,
    enum: ORDER_STATUSES,
    default: 'CONFIRMED',
    index: true,
  })
  status: OrderStatus;

  @Prop({
    type: Types.ObjectId,
    ref: 'Shipment',
  })
  shipmentId?: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({ trim: true, maxlength: 2000 })
  notes?: string;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

OrderSchema.index({ branchId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
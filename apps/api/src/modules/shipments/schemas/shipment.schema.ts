
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

import type {
  ShipmentStatus,
  ChinaWarehouseStatus,
} from '@moveera/shared';

export type ShipmentDocument = HydratedDocument<
  Shipment & {
    createdAt: Date;
    updatedAt: Date;
  }
>;

@Schema({ _id: false })
export class ShipmentStatusHistory {
  @Prop({
    type: String,
    enum: [
      'QUOTATION_REQUESTED',
      'QUOTATION_PREPARED',
      'ORDER_CONFIRMED',
      'RECEIVED_AT_CHINA_WAREHOUSE',
      'PROCESSING',
      'IN_TRANSIT',
      'ARRIVED_IN_BANGLADESH',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'DELAYED',
      'RETURNED',
      'HELD',
      'FAILED_DELIVERY',
    ],
    required: true,
  })
  status: ShipmentStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy: Types.ObjectId;

  @Prop({ trim: true, maxlength: 500 })
  note?: string;

  @Prop({ default: Date.now })
  changedAt: Date;
}

export const ShipmentStatusHistorySchema =
  SchemaFactory.createForClass(ShipmentStatusHistory);

/**
 * Internal China Warehouse operational history.
 * This history is not exposed through public tracking.
 */
@Schema({ _id: false })
export class ChinaWarehouseHistory {
  @Prop({
    type: String,
    enum: [
      'EXPECTED',
      'RECEIVED',
      'INSPECTION',
      'READY_FOR_DISPATCH',
      'DISPATCHED',
    ],
    required: true,
  })
  status: ChinaWarehouseStatus;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  updatedBy: Types.ObjectId;

  @Prop({
    trim: true,
    maxlength: 500,
  })
  note?: string;

  @Prop({
    default: Date.now,
  })
  changedAt: Date;
}

export const ChinaWarehouseHistorySchema =
  SchemaFactory.createForClass(ChinaWarehouseHistory);

@Schema({
  timestamps: true,
  collection: 'shipments',
})
export class Shipment {
  @Prop({
    required: true,
    unique: true,
    index: true,
    trim: true,
    uppercase: true,
  })
  trackingNumber: string;

  // Links a shipment to the order that created it.
  @Prop({
    type: Types.ObjectId,
    ref: 'Order',
    unique: true,
    sparse: true,
    index: true,
  })
  orderId?: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 100 })
  senderName: string;

  @Prop({ required: true, trim: true, maxlength: 30 })
  senderPhone: string;

  @Prop({ trim: true, lowercase: true, maxlength: 254 })
  senderEmail?: string;

  @Prop({ required: true, trim: true, maxlength: 100 })
  receiverName: string;

  @Prop({ required: true, trim: true, maxlength: 30 })
  receiverPhone: string;

  @Prop({ trim: true, lowercase: true, maxlength: 254 })
  receiverEmail?: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'Branch',
    required: true,
    index: true,
  })
  originBranchId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Branch',
    required: true,
    index: true,
  })
  destinationBranchId: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 1000 })
  packageDescription: string;

  @Prop({ required: true, min: 0.01 })
  weightKg: number;

  @Prop({ min: 0, default: 0 })
  declaredValue: number;

  @Prop({
    type: String,
    enum: [
      'QUOTATION_REQUESTED',
      'QUOTATION_PREPARED',
      'ORDER_CONFIRMED',
      'RECEIVED_AT_CHINA_WAREHOUSE',
      'PROCESSING',
      'IN_TRANSIT',
      'ARRIVED_IN_BANGLADESH',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'DELAYED',
      'RETURNED',
      'HELD',
      'FAILED_DELIVERY',
    ],
    default: 'QUOTATION_REQUESTED',
    required: true,
    index: true,
  })
  status: ShipmentStatus;

  @Prop({
    type: String,
    enum: [
      'EXPECTED',
      'RECEIVED',
      'INSPECTION',
      'READY_FOR_DISPATCH',
      'DISPATCHED',
    ],
    index: true,
  })
  chinaWarehouseStatus?: ChinaWarehouseStatus;

  @Prop({
    type: [ChinaWarehouseHistorySchema],
    default: [],
  })
  chinaWarehouseHistory: ChinaWarehouseHistory[];

  @Prop({ trim: true, maxlength: 2000 })
  internalNotes?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  assignedTo?: Types.ObjectId;

  @Prop({ type: [ShipmentStatusHistorySchema], default: [] })
  statusHistory: ShipmentStatusHistory[];
}

export const ShipmentSchema =
  SchemaFactory.createForClass(Shipment);

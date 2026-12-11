
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SettingsDocument = HydratedDocument<Settings>;

@Schema({ _id: false })
export class CompanyProfile {
  @Prop({ default: 'MOVEERA' })
  name: string;

  @Prop({ default: '' })
  email: string;

  @Prop({ default: '' })
  phone: string;

  @Prop({ default: '' })
  website: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ default: '' })
  logo: string;
}

@Schema({ _id: false })
export class PricingDefaults {
  @Prop({ default: 'BDT', enum: ['BDT', 'USD', 'CNY'] })
  currency: string;

  @Prop({ default: 30, min: 1 })
  quotationValidityDays: number;

  @Prop({ default: 0, min: 0 })
  defaultShippingCharge: number;

  @Prop({ default: 0, min: 0, max: 100 })
  defaultDiscountPercentage: number;

  @Prop({ default: 0, min: 0, max: 100 })
  defaultTaxPercentage: number;
}

@Schema({
  timestamps: true,
  collection: 'settings',
})
export class Settings {
  @Prop({
    type: String,
    required: true,
    unique: true,
    default: 'global',
    immutable: true,
  })
  key: string;

  @Prop({
    type: CompanyProfile,
    default: () => ({}),
  })
  company: CompanyProfile;

  @Prop({
    type: PricingDefaults,
    default: () => ({}),
  })
  pricing: PricingDefaults;

  @Prop({ default: true })
  allowStaffShipmentStatusUpdates: boolean;

  @Prop({ default: true })
  requireShipmentStatusNoteForExceptions: boolean;

  @Prop({ default: '' })
  internalOperationalNotice: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
  })
  updatedBy?: Types.ObjectId;
}

export const SettingsSchema = SchemaFactory.createForClass(Settings);

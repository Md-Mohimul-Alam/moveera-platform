
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type BranchDocument = HydratedDocument<Branch>;

@Schema({
  timestamps: true,
  collection: 'branches',
})
export class Branch {
  @Prop({
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100,
  })
  name: string;

  @Prop({
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    minlength: 2,
    maxlength: 20,
  })
  code: string;

  @Prop({
    trim: true,
    maxlength: 250,
  })
  address?: string;

  @Prop({
    trim: true,
    maxlength: 100,
  })
  city?: string;

  @Prop({
    default: true,
  })
  isActive: boolean;

  @Prop({
    type: Boolean,
    default: false,
  })
  isChinaWarehouse: boolean;

  @Prop({
    type: Boolean,
    default: false,
  })
  isDhakaBranch: boolean;
}

export const BranchSchema = SchemaFactory.createForClass(Branch);

BranchSchema.index(
  { isChinaWarehouse: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isChinaWarehouse: true,
    },
  },
);

BranchSchema.index(
  { isDhakaBranch: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isDhakaBranch: true,
    },
  },
);

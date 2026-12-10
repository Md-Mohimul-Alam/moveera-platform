
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { UserRole } from '@moveera/shared';

export type UserDocument = HydratedDocument<User>;

@Schema({
  timestamps: true,
  collection: 'users',
})
export class User {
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
    lowercase: true,
    trim: true,
    index: true,
  })
  email: string;

  @Prop({
    required: true,
    select: false,
  })
  password: string;

  @Prop({
    type: String,
    enum: ['ADMIN_OWNER', 'BRANCH_MANAGER', 'STAFF'],
    default: 'STAFF',
    required: true,
  })
  role: UserRole;

  @Prop({
    type: [Types.ObjectId],
    ref: 'Branch',
    default: [],
  })
  branchIds: Types.ObjectId[];

  @Prop({
    default: true,
  })
  isActive: boolean;

  @Prop({
    default: false,
  })
  isEmailVerified: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);

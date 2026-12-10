
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';

import type { UserRole } from '@moveera/shared';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async findAll(filter: Record<string, unknown> = {}) {
    return this.userModel
      .find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .exec();
  }

  async create(data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    branchIds?: string[];
  }): Promise<UserDocument> {
    const email = data.email.toLowerCase().trim();

    const existingUser = await this.userModel
      .findOne({ email })
      .exec();

    if (existingUser) {
      throw new ConflictException(
        'Email address is already registered',
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    try {
      return await this.userModel.create({
        name: data.name.trim(),
        email,
        password: passwordHash,
        role: data.role,
        branchIds: data.branchIds ?? [],
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException(
          'Email address is already registered',
        );
      }

      throw error;
    }
  }

  async update(
    id: string,
    data: {
      name?: string;
      email?: string;
      role?: UserRole;
      branchIds?: string[];
      isActive?: boolean;
    },
  ): Promise<UserDocument> {
    const updateData = { ...data };

    if (updateData.email) {
      updateData.email = updateData.email.toLowerCase().trim();

      const existingUser = await this.userModel
        .findOne({
          email: updateData.email,
          _id: { $ne: id },
        })
        .exec();

      if (existingUser) {
        throw new ConflictException(
          'Email address is already registered',
        );
      }
    }

    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }

    try {
      const user = await this.userModel
        .findByIdAndUpdate(id, updateData, {
          new: true,
          runValidators: true,
        })
        .exec();

      if (!user) {
        throw new NotFoundException('User not found');
      }

      return user;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException(
          'Email address is already registered',
        );
      }

      throw error;
    }
  }

  async setActiveStatus(
    id: string,
    isActive: boolean,
  ): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(
        id,
        { isActive },
        { new: true, runValidators: true },
      )
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
}

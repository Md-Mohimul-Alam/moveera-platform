
import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { Branch, BranchDocument } from './schemas/branch.schema';
import { UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class BranchesService {
  constructor(
    @InjectModel(Branch.name)
    private readonly branchModel: Model<BranchDocument>,
  ) {}

  async create(data: {
    name: string;
    code: string;
    address?: string;
    city?: string;
  }): Promise<BranchDocument> {
    const code = data.code.trim().toUpperCase();

    const existing = await this.branchModel
      .findOne({ code })
      .exec();

    if (existing) {
      throw new ConflictException('Branch code already exists');
    }

    return this.branchModel.create({
      ...data,
      code,
      name: data.name.trim(),
      isChinaWarehouse: false,
      isDhakaBranch: false,
    });
  }

  async findAll(): Promise<BranchDocument[]> {
    return this.branchModel
      .find()
      .sort({ name: 1 })
      .exec();
  }

  async findActive(): Promise<BranchDocument[]> {
    return this.branchModel
      .find({ isActive: true })
      .sort({ name: 1 })
      .exec();
  }

  async findAccessible(
    actor: UserDocument,
  ): Promise<BranchDocument[]> {
    if (actor.role === 'ADMIN_OWNER') {
      return this.findActive();
    }

    const branchIds = (actor.branchIds || [])
      .map((branch) =>
        branch instanceof Types.ObjectId
          ? branch
          : (branch as any)?._id || branch,
      )
      .filter((id) => Types.ObjectId.isValid(String(id)))
      .map((id) => new Types.ObjectId(String(id)));

    if (branchIds.length === 0) {
      return [];
    }

    return this.branchModel
      .find({
        _id: { $in: branchIds },
        isActive: true,
      })
      .sort({ name: 1 })
      .exec();
  }

  async findById(id: string): Promise<BranchDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Branch not found');
    }

    const branch = await this.branchModel
      .findById(id)
      .exec();

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    return branch;
  }

  /**
   * Returns the currently designated active China Warehouse branch.
   */
  async findChinaWarehouse(): Promise<BranchDocument> {
    const branch = await this.branchModel
      .findOne({
        isChinaWarehouse: true,
        isActive: true,
      })
      .exec();

    if (!branch) {
      throw new NotFoundException(
        'China Warehouse branch has not been designated',
      );
    }

    return branch;
  }

  /**
   * Returns the currently designated active Dhaka branch.
   */
  async findDhakaBranch(): Promise<BranchDocument> {
    const branch = await this.branchModel
      .findOne({
        isDhakaBranch: true,
        isActive: true,
      })
      .exec();

    if (!branch) {
      throw new NotFoundException(
        'Dhaka branch has not been designated',
      );
    }

    return branch;
  }

  async update(
    id: string,
    data: {
      name?: string;
      code?: string;
      address?: string;
      city?: string;
      isChinaWarehouse?: boolean;
      isDhakaBranch?: boolean;
    },
  ): Promise<BranchDocument> {
    const currentBranch = await this.findById(id);

    const updateData = { ...data };

    if (updateData.name !== undefined) {
      updateData.name = updateData.name.trim();
    }

    if (updateData.code !== undefined) {
      updateData.code = updateData.code.trim().toUpperCase();

      const existing = await this.branchModel
        .findOne({
          code: updateData.code,
          _id: { $ne: id },
        })
        .exec();

      if (existing) {
        throw new ConflictException(
          'Branch code already exists',
        );
      }
    }

    if (updateData.isChinaWarehouse === true) {
      if (!currentBranch.isActive) {
        throw new BadRequestException(
          'An inactive branch cannot be designated as the China Warehouse',
        );
      }

      await this.branchModel.updateMany(
        {
          _id: { $ne: currentBranch._id },
          isChinaWarehouse: true,
        },
        {
          $set: { isChinaWarehouse: false },
        },
      );
    }

    if (updateData.isDhakaBranch === true) {
      if (!currentBranch.isActive) {
        throw new BadRequestException(
          'An inactive branch cannot be designated as the Dhaka branch',
        );
      }

      await this.branchModel.updateMany(
        {
          _id: { $ne: currentBranch._id },
          isDhakaBranch: true,
        },
        {
          $set: { isDhakaBranch: false },
        },
      );
    }

    const branch = await this.branchModel
      .findByIdAndUpdate(
        id,
        updateData,
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    return branch;
  }

  async deactivate(id: string): Promise<BranchDocument> {
    const branch = await this.findById(id);

    if (branch.isChinaWarehouse) {
      throw new BadRequestException(
        'Remove the China Warehouse designation before deactivating this branch',
      );
    }

    if (branch.isDhakaBranch) {
      throw new BadRequestException(
        'Remove the Dhaka branch designation before deactivating this branch',
      );
    }

    branch.isActive = false;
    await branch.save();

    return branch;
  }

  async activate(id: string): Promise<BranchDocument> {
    const branch = await this.branchModel
      .findByIdAndUpdate(
        id,
        { isActive: true },
        { new: true },
      )
      .exec();

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    return branch;
  }
}

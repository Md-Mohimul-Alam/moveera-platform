import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Branch, BranchDocument } from './schemas/branch.schema';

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

    const existing = await this.branchModel.findOne({ code }).exec();

    if (existing) {
      throw new ConflictException('Branch code already exists');
    }

    return this.branchModel.create({
      ...data,
      code,
      name: data.name.trim(),
    });
  }

  async findAll(): Promise<BranchDocument[]> {
    return this.branchModel.find().sort({ name: 1 }).exec();
  }

  async findActive(): Promise<BranchDocument[]> {
    return this.branchModel
      .find({ isActive: true })
      .sort({ name: 1 })
      .exec();
  }

  async findById(id: string): Promise<BranchDocument> {
    const branch = await this.branchModel.findById(id).exec();

    if (!branch) {
      throw new NotFoundException('Branch not found');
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
    },
  ): Promise<BranchDocument> {
    if (data.code) {
      data.code = data.code.trim().toUpperCase();

      const existing = await this.branchModel
        .findOne({
          code: data.code,
          _id: { $ne: id },
        })
        .exec();

      if (existing) {
        throw new ConflictException('Branch code already exists');
      }
    }

    const branch = await this.branchModel
      .findByIdAndUpdate(
        id,
        {
          ...data,
          ...(data.name ? { name: data.name.trim() } : {}),
        },
        { new: true, runValidators: true },
      )
      .exec();

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    return branch;
  }

   async deactivate(id: string): Promise<BranchDocument> {
    const branch = await this.branchModel
      .findByIdAndUpdate(
        id,
        { isActive: false },
        { new: true },
      )
      .exec();

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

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
  


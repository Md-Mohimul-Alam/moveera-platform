import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';

import {
  QuoteInquiry,
  QuoteInquiryDocument,
} from './schemas/quote-inquiry.schema';

import { CreateQuoteInquiryDto } from './dto/create-quote-inquiry.dto';
import { UpdateQuoteInquiryDto } from './dto/update-quote-inquiry.dto';

import { BranchesService } from '../branches/branches.service';
import { UserDocument } from '../users/schemas/user.schema';

type Actor = UserDocument;

@Injectable()
export class QuoteInquiriesService {
  constructor(
    @InjectModel(QuoteInquiry.name)
    private readonly inquiryModel: Model<QuoteInquiryDocument>,
    private readonly branchesService: BranchesService,
  ) {}

  private getBranchIds(actor: Actor): string[] {
    return (actor.branchIds || [])
      .map((branch) =>
        String(
          branch instanceof Types.ObjectId
            ? branch
            : (branch as any)?._id || branch,
        ),
      )
      .filter((id) => Types.ObjectId.isValid(id));
  }

  private getAccessFilter(actor: Actor) {
    if (actor.role === 'ADMIN_OWNER') {
      return {};
    }

    return {
      assignedBranchId: {
        $in: this.getBranchIds(actor).map(
          (id) => new Types.ObjectId(id),
        ),
      },
    };
  }

  private async generateInquiryNumber(): Promise<string> {
    const now = new Date();
    const date = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('');

    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(3).toString('hex').toUpperCase();
      const inquiryNumber = `MVR-R-${date}-${suffix}`;

      const exists = await this.inquiryModel.exists({
        inquiryNumber,
      });

      if (!exists) {
        return inquiryNumber;
      }
    }

    throw new BadRequestException(
      'Could not generate an inquiry number. Please try again.',
    );
  }

  async create(data: CreateQuoteInquiryDto) {
    const inquiryNumber = await this.generateInquiryNumber();

    const inquiry = await this.inquiryModel.create({
      ...data,
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone.trim(),
      origin: data.origin.trim(),
      destination: data.destination.trim(),
      productDescription: data.productDescription.trim(),
      weight: data.weight?.trim(),
      additionalInfo: data.additionalInfo?.trim(),
      inquiryNumber,
      status: 'NEW',
      assignedBranchId: null,
    });

    return inquiry;
  }

  async findAll(actor: Actor) {
    return this.inquiryModel
      .find(this.getAccessFilter(actor))
      .populate('assignedBranchId', 'name code city')
      .populate('assignedBy', 'name email')
      .populate('quotationId', 'quotationNumber status total currency')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string, actor: Actor) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid inquiry ID.');
    }

    const inquiry = await this.inquiryModel
      .findOne({
        _id: new Types.ObjectId(id),
        ...this.getAccessFilter(actor),
      })
      .populate('assignedBranchId', 'name code city')
      .populate('assignedBy', 'name email')
      .populate('quotationId', 'quotationNumber status total currency')
      .exec();

    if (!inquiry) {
      throw new NotFoundException('Quote inquiry not found.');
    }

    return inquiry;
  }

  async update(
    id: string,
    data: UpdateQuoteInquiryDto,
    actor: Actor,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid inquiry ID.');
    }

    const inquiry = await this.inquiryModel.findOne({
      _id: new Types.ObjectId(id),
      ...this.getAccessFilter(actor),
    });

    if (!inquiry) {
      throw new NotFoundException('Quote inquiry not found.');
    }

    if (data.assignedBranchId !== undefined) {
      if (actor.role !== 'ADMIN_OWNER') {
        throw new ForbiddenException(
          'Only Admin / Owner can assign inquiries to branches.',
        );
      }

      const branch = await this.branchesService.findById(
        data.assignedBranchId,
      );

      if (!branch.isActive) {
        throw new BadRequestException(
          'Cannot assign an inquiry to an inactive branch.',
        );
      }

      inquiry.assignedBranchId = branch._id as Types.ObjectId;
      inquiry.assignedBy = actor._id as Types.ObjectId;
    }

    if (data.status !== undefined) {
      inquiry.status = data.status;
    }

    if (data.internalNote !== undefined) {
      inquiry.internalNote = data.internalNote.trim();
    }

    await inquiry.save();

    return this.findById(String(inquiry._id), actor);
  }
}

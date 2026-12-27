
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
  Quotation,
  QuotationDocument,
} from './schemas/quotation.schema';

import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { UpdateQuotationStatusDto } from './dto/update-quotation-status.dto';

import { BranchesService } from '../branches/branches.service';
import { UserDocument } from '../users/schemas/user.schema';

type Actor = UserDocument;

const EDITABLE_STATUSES = ['DRAFT'];

@Injectable()
export class QuotationsService {
  constructor(
    @InjectModel(Quotation.name)
    private readonly quotationModel: Model<QuotationDocument>,
    private readonly branchesService: BranchesService,
  ) {}

  private getBranchIds(actor: Actor): string[] {
    return (actor.branchIds || []).map((branch) =>
      String(
        branch instanceof Types.ObjectId
          ? branch
          : (branch as any)?._id || branch,
      ),
    );
  }

  private async validateBranch(
    branchId: string,
    actor: Actor,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(branchId)) {
      throw new BadRequestException('Invalid branch ID.');
    }

    const branch = await this.branchesService.findById(branchId);

    if (!branch.isActive) {
      throw new BadRequestException('Selected branch is inactive.');
    }

    if (
      actor.role !== 'ADMIN_OWNER' &&
      !this.getBranchIds(actor).includes(String(branch._id))
    ) {
      throw new ForbiddenException(
        'You do not have access to this branch.',
      );
    }
  }

  private getAccessFilter(actor: Actor) {
    if (actor.role === 'ADMIN_OWNER') {
      return {};
    }

    const branchIds = this.getBranchIds(actor).map(
      (id) => new Types.ObjectId(id),
    );

    return {
      branchId: { $in: branchIds },
    };
  }

  private async generateQuotationNumber(): Promise<string> {
    const date = new Date();

    const datePart = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('');

    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(3)
        .toString('hex')
        .toUpperCase();

      const quotationNumber = `MVR-Q-${datePart}-${suffix}`;

      const exists = await this.quotationModel.exists({
        quotationNumber,
      });

      if (!exists) {
        return quotationNumber;
      }
    }

    throw new BadRequestException(
      'Could not generate a quotation number. Please try again.',
    );
  }

  private calculateTotals(
    items: {
      description: string;
      quantity: number;
      unitPrice: number;
    }[],
    discount = 0,
    taxPercentage = 0,
    shipping = 0,
  ) {
    if (!items?.length) {
      throw new BadRequestException(
        'A quotation must contain at least one item.',
      );
    }

    const normalizedItems = items.map((item, index) => {
      const description = item.description?.trim();
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);

      if (!description) {
        throw new BadRequestException(
          `Description is required for quotation item ${index + 1}.`,
        );
      }

      if (description.length > 160) {
        throw new BadRequestException(
          `Description for quotation item ${index + 1} cannot exceed 160 characters.`,
        );
      }

      if (
        !Number.isFinite(quantity) ||
        !Number.isFinite(unitPrice) ||
        quantity <= 0 ||
        unitPrice < 0
      ) {
        throw new BadRequestException(
          'Quotation item quantity and price must be valid.',
        );
      }

      return {
        description,
        quantity,
        unitPrice,
        amount: Number((quantity * unitPrice).toFixed(2)),
      };
    });

    const subtotal = Number(
      normalizedItems
        .reduce((sum, item) => sum + item.amount, 0)
        .toFixed(2),
    );

    const normalizedDiscount = Number(discount);
    const normalizedTax = Number(taxPercentage);
    const normalizedShipping = Number(shipping);

    if (
      !Number.isFinite(normalizedDiscount) ||
      normalizedDiscount < 0 ||
      normalizedDiscount > subtotal
    ) {
      throw new BadRequestException(
        'Discount cannot exceed the subtotal.',
      );
    }

    if (
      !Number.isFinite(normalizedTax) ||
      normalizedTax < 0 ||
      normalizedTax > 100
    ) {
      throw new BadRequestException(
        'Tax percentage must be between 0 and 100.',
      );
    }

    if (
      !Number.isFinite(normalizedShipping) ||
      normalizedShipping < 0
    ) {
      throw new BadRequestException(
        'Shipping charge cannot be negative.',
      );
    }

    const taxableAmount = subtotal - normalizedDiscount;

    const tax = Number(
      ((taxableAmount * normalizedTax) / 100).toFixed(2),
    );

    const total = Number(
      (taxableAmount + tax + normalizedShipping).toFixed(2),
    );

    return {
      items: normalizedItems,
      subtotal,
      discount: normalizedDiscount,
      tax,
      shipping: normalizedShipping,
      total,
    };
  }

  async create(
    data: CreateQuotationDto,
    actor: Actor,
  ) {
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff cannot create quotations.',
      );
    }

    await this.validateBranch(data.branchId, actor);

    const totals = this.calculateTotals(
      data.items,
      data.discount ?? 0,
      data.taxPercentage ?? 0,
      data.shipping ?? 0,
    );

    const validityDays = data.validityDays ?? 30;

    if (
      !Number.isInteger(validityDays) ||
      validityDays < 1 ||
      validityDays > 365
    ) {
      throw new BadRequestException(
        'Quotation validity must be between 1 and 365 days.',
      );
    }

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + validityDays);

    const quotationNumber =
      await this.generateQuotationNumber();

    const quotation = await this.quotationModel.create({
      quotationNumber,
      branchId: new Types.ObjectId(data.branchId),
      customer: data.customer,
      ...totals,
      currency: data.currency ?? 'BDT',
      validityDays,
      validUntil,
      status: 'DRAFT',
      notes: data.notes ?? '',
      terms: data.terms ?? '',
      createdBy: actor._id,
      updatedBy: actor._id,
    });

    return quotation.populate([
      { path: 'branchId' },
      { path: 'createdBy', select: 'name email role' },
      { path: 'updatedBy', select: 'name email role' },
    ]);
  }

  async findAll(actor: Actor) {
    return this.quotationModel
      .find(this.getAccessFilter(actor))
      .populate('branchId')
      .populate('createdBy', 'name email role')
      .populate('updatedBy', 'name email role')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string, actor: Actor) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid quotation ID.');
    }

    const quotation = await this.quotationModel
      .findOne({
        _id: new Types.ObjectId(id),
        ...this.getAccessFilter(actor),
      })
      .populate('branchId')
      .populate('createdBy', 'name email role')
      .populate('updatedBy', 'name email role')
      .exec();

    if (!quotation) {
      throw new NotFoundException('Quotation not found.');
    }

    return quotation;
  }

  async update(
    id: string,
    data: UpdateQuotationDto,
    actor: Actor,
  ) {
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff cannot update quotations.',
      );
    }

    const quotation = await this.quotationModel.findOne({
      _id: id,
      ...this.getAccessFilter(actor),
    });

    if (!quotation) {
      throw new NotFoundException('Quotation not found.');
    }

    if (!EDITABLE_STATUSES.includes(quotation.status)) {
      throw new BadRequestException(
        'Only draft quotations can be edited.',
      );
    }

    if (data.branchId && data.branchId !== String(quotation.branchId)) {
      await this.validateBranch(data.branchId, actor);
      quotation.branchId = new Types.ObjectId(data.branchId);
    }

    if (data.customer) {
      quotation.customer = data.customer as any;
    }

    if (data.items) {
      const totals = this.calculateTotals(
        data.items,
        data.discount ?? quotation.discount,
        data.taxPercentage ??
          (quotation.subtotal > 0
            ? (quotation.tax /
                (quotation.subtotal - quotation.discount)) *
              100
            : 0),
        data.shipping ?? quotation.shipping,
      );

      quotation.items = totals.items as any;
      quotation.subtotal = totals.subtotal;
      quotation.discount = totals.discount;
      quotation.tax = totals.tax;
      quotation.shipping = totals.shipping;
      quotation.total = totals.total;
    } else if (
      data.discount !== undefined ||
      data.taxPercentage !== undefined ||
      data.shipping !== undefined
    ) {
      const currentTaxPercentage =
        data.taxPercentage ??
        (quotation.subtotal > quotation.discount
          ? (quotation.tax /
              (quotation.subtotal - quotation.discount)) *
            100
          : 0);

      const totals = this.calculateTotals(
        quotation.items as any,
        data.discount ?? quotation.discount,
        currentTaxPercentage,
        data.shipping ?? quotation.shipping,
      );

      quotation.subtotal = totals.subtotal;
      quotation.discount = totals.discount;
      quotation.tax = totals.tax;
      quotation.shipping = totals.shipping;
      quotation.total = totals.total;
    }

    if (data.currency) {
      quotation.currency = data.currency;
    }

    if (data.validityDays !== undefined) {
      if (
        !Number.isInteger(data.validityDays) ||
        data.validityDays < 1 ||
        data.validityDays > 365
      ) {
        throw new BadRequestException(
          'Quotation validity must be between 1 and 365 days.',
        );
      }

      quotation.validityDays = data.validityDays;

      const validUntil = new Date();
      validUntil.setDate(
        validUntil.getDate() + data.validityDays,
      );
      quotation.validUntil = validUntil;
    }

    if (data.notes !== undefined) {
      quotation.notes = data.notes;
    }

    if (data.terms !== undefined) {
      quotation.terms = data.terms;
    }

    quotation.updatedBy = actor._id as Types.ObjectId;

    await quotation.save();

    return this.findById(String(quotation._id), actor);
  }

  async updateStatus(
    id: string,
    data: UpdateQuotationStatusDto,
    actor: Actor,
  ) {
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff cannot change quotation status.',
      );
    }

    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid quotation ID.');
    }

    const quotation = await this.quotationModel.findOne({
      _id: new Types.ObjectId(id),
      ...this.getAccessFilter(actor),
    });

    if (!quotation) {
      throw new NotFoundException('Quotation not found.');
    }

    if (data.status === 'SENT') {
      if (quotation.status !== 'DRAFT') {
        throw new BadRequestException(
          'Only draft quotations can be sent.',
        );
      }
    }

    if (
      data.status === 'ACCEPTED' ||
      data.status === 'REJECTED'
    ) {
      if (quotation.status !== 'SENT') {
        throw new BadRequestException(
          'Only sent quotations can be accepted or rejected.',
        );
      }
    }

    if (
      data.status === 'ACCEPTED' &&
      new Date(quotation.validUntil).getTime() < Date.now()
    ) {
      quotation.status = 'EXPIRED';
      quotation.updatedBy = actor._id as Types.ObjectId;
      await quotation.save();

      throw new BadRequestException(
        'This quotation has expired and cannot be accepted.',
      );
    }

    quotation.status = data.status;
    quotation.updatedBy = actor._id as Types.ObjectId;

    await quotation.save();

    return this.findById(String(quotation._id), actor);
  }
}

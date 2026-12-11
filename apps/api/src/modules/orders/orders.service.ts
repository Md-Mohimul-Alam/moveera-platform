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
  Order,
  OrderDocument,
} from './schemas/order.schema';

import {
  Quotation,
  QuotationDocument,
} from '../quotations/schemas/quotation.schema';

import { ConvertQuotationDto } from './dto/convert-quotation.dto';
import { UserDocument } from '../users/schemas/user.schema';

type Actor = UserDocument;

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,

    @InjectModel(Quotation.name)
    private readonly quotationModel: Model<QuotationDocument>,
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

  private getAccessFilter(actor: Actor) {
    if (actor.role === 'ADMIN_OWNER') {
      return {};
    }

    return {
      branchId: {
        $in: this.getBranchIds(actor).map(
          (id) => new Types.ObjectId(id),
        ),
      },
    };
  }

  private async generateOrderNumber(): Promise<string> {
    const now = new Date();

    const date = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('');

    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(3)
        .toString('hex')
        .toUpperCase();

      const orderNumber = `MVR-ORD-${date}-${suffix}`;

      const exists = await this.orderModel.exists({
        orderNumber,
      });

      if (!exists) {
        return orderNumber;
      }
    }

    throw new BadRequestException(
      'Could not generate an order number. Please try again.',
    );
  }

  async convertQuotation(
    data: ConvertQuotationDto,
    actor: Actor,
  ) {
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff cannot convert quotations into orders.',
      );
    }

    if (!Types.ObjectId.isValid(data.quotationId)) {
      throw new BadRequestException('Invalid quotation ID.');
    }

    const quotation = await this.quotationModel.findOne({
      _id: new Types.ObjectId(data.quotationId),
      ...this.getAccessFilter(actor),
    });

    if (!quotation) {
      throw new NotFoundException('Quotation not found.');
    }

    // Return the existing order if this quotation was
    // already converted. This makes repeated requests safe.
    const existingOrder = await this.orderModel
      .findOne({ quotationId: quotation._id })
      .populate('branchId')
      .populate('quotationId')
      .populate('createdBy', 'name email role')
      .exec();

    if (existingOrder) {
      if (quotation.status !== 'CONVERTED') {
        quotation.status = 'CONVERTED';
        quotation.orderId = existingOrder._id as Types.ObjectId;
        quotation.convertedAt = new Date();
        quotation.updatedBy = actor._id as Types.ObjectId;
        await quotation.save();
      }

      return existingOrder;
    }

    if (quotation.status !== 'ACCEPTED') {
      throw new BadRequestException(
        'Only accepted quotations can be converted into orders.',
      );
    }

    if (
      quotation.validUntil &&
      quotation.validUntil.getTime() < Date.now()
    ) {
      quotation.status = 'EXPIRED';
      quotation.updatedBy = actor._id as Types.ObjectId;
      await quotation.save();

      throw new BadRequestException(
        'This quotation has expired and cannot be converted.',
      );
    }

    const orderNumber = await this.generateOrderNumber();

    let order: OrderDocument;

    try {
      order = await this.orderModel.create({
        orderNumber,
        quotationId: quotation._id,
        branchId: quotation.branchId,
        customer: {
          name: quotation.customer.name,
          email: quotation.customer.email,
          phone: quotation.customer.phone,
          company: quotation.customer.company,
          address: quotation.customer.address,
        },
        items: quotation.items.map((item: any) => ({
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: item.amount,
        })),
        currency: quotation.currency,
        subtotal: quotation.subtotal,
        discount: quotation.discount,
        tax: quotation.tax,
        shipping: quotation.shipping,
        total: quotation.total,
        status: 'CONFIRMED',
        createdBy: actor._id,
        notes: data.notes ?? quotation.notes ?? '',
      });
    } catch (error: any) {
      // The unique quotationId index prevents two orders
      // from being created for the same quotation.
      if (error?.code === 11000) {
        const duplicate = await this.orderModel
          .findOne({ quotationId: quotation._id })
          .populate('branchId')
          .populate('quotationId')
          .populate('createdBy', 'name email role')
          .exec();

        if (duplicate) {
          return duplicate;
        }
      }

      throw error;
    }

    quotation.status = 'CONVERTED';
    quotation.orderId = order._id as Types.ObjectId;
    quotation.convertedAt = new Date();
    quotation.updatedBy = actor._id as Types.ObjectId;

    await quotation.save();

    return this.orderModel
      .findById(order._id)
      .populate('branchId')
      .populate('quotationId')
      .populate('createdBy', 'name email role')
      .exec();
  }

  async findAll(actor: Actor) {
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff cannot access order management.',
      );
    }

    return this.orderModel
      .find(this.getAccessFilter(actor))
      .populate('branchId')
      .populate('quotationId')
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string, actor: Actor) {
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff cannot access order management.',
      );
    }

    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid order ID.');
    }

    const order = await this.orderModel
      .findOne({
        _id: new Types.ObjectId(id),
        ...this.getAccessFilter(actor),
      })
      .populate('branchId')
      .populate('quotationId')
      .populate('createdBy', 'name email role')
      .exec();

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }
}

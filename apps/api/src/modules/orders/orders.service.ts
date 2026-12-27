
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
import { ShipmentsService } from '../shipments/shipments.service';

type Actor = UserDocument;

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,

    @InjectModel(Quotation.name)
    private readonly quotationModel: Model<QuotationDocument>,

    private readonly shipmentsService: ShipmentsService,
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

  private buildPackageDescription(items: any[]): string {
    const description = (items || [])
      .map((item) => {
        const itemDescription = String(
          item.description || '',
        ).trim();

        const quantity = Number(item.quantity || 0);

        return itemDescription
          ? `${itemDescription} (Qty: ${quantity})`
          : '';
      })
      .filter(Boolean)
      .join('; ');

    if (!description) {
      throw new BadRequestException(
        'The quotation has no valid item descriptions for shipment creation.',
      );
    }

    return description.slice(0, 1000);
  }

  private async ensureShipment(
    order: OrderDocument,
    data: ConvertQuotationDto,
    actor: Actor,
  ) {
    if (order.shipmentId) {
      return order;
    }

    const receiverName = order.customer?.name?.trim();
    const receiverPhone = order.customer?.phone?.trim();

    if (!receiverName || !receiverPhone) {
      throw new BadRequestException(
        'The order customer must have a name and phone number before creating a shipment.',
      );
    }

    const originBranchId = String(order.branchId);

    const shipment = await this.shipmentsService.createFromConfirmedOrder(
      {
        orderId: String(order._id),
        senderPhone: data.senderPhone,
        senderEmail: data.senderEmail,
        originBranchId,
        destinationBranchId: data.destinationBranchId,
        receiverName,
        receiverPhone,
        receiverEmail: order.customer.email,
        packageDescription: this.buildPackageDescription(order.items),
        weightKg: data.weightKg,
        declaredValue: order.total,
        internalNotes: data.notes,
      },
      actor,
    );

    order.shipmentId = shipment._id as Types.ObjectId;
    await order.save();

    return order;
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

    if (!Types.ObjectId.isValid(data.destinationBranchId)) {
      throw new BadRequestException('Invalid destination branch ID.');
    }

    if (!data.senderPhone?.trim()) {
      throw new BadRequestException('Sender phone is required.');
    }

    if (
      !Number.isFinite(Number(data.weightKg)) ||
      Number(data.weightKg) < 0.01 ||
      Number(data.weightKg) > 100000
    ) {
      throw new BadRequestException(
        'Package weight must be between 0.01 and 100000 kg.',
      );
    }

    const quotation = await this.quotationModel.findOne({
      _id: new Types.ObjectId(data.quotationId),
      ...this.getAccessFilter(actor),
    });

    if (!quotation) {
      throw new NotFoundException('Quotation not found.');
    }

    let order = await this.orderModel
      .findOne({ quotationId: quotation._id })
      .exec();

    // An order may already exist from an earlier conversion.
    // If it has no shipment yet, this request can complete the link.
    if (order) {
      if (!order.shipmentId) {
        await this.ensureShipment(order, data, actor);
      }

      if (quotation.status !== 'CONVERTED') {
        quotation.status = 'CONVERTED';
        quotation.orderId = order._id as Types.ObjectId;
        quotation.convertedAt = new Date();
        quotation.updatedBy = actor._id as Types.ObjectId;
        await quotation.save();
      }

      return this.orderModel
        .findById(order._id)
        .populate('branchId')
        .populate('quotationId')
        .populate('shipmentId')
        .populate('createdBy', 'name email role')
        .exec();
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
          .exec();

        if (duplicate) {
          order = duplicate;
        } else {
          throw error;
        }
      } else {
        throw error;
      }
    }

    try {
      await this.ensureShipment(order, data, actor);

      quotation.status = 'CONVERTED';
      quotation.orderId = order._id as Types.ObjectId;
      quotation.convertedAt = new Date();
      quotation.updatedBy = actor._id as Types.ObjectId;

      await quotation.save();
    } catch (error) {
      // If shipment creation fails for a newly-created order,
      // remove the incomplete order so the quotation remains
      // available for a clean retry.
      //
      // Do not delete an order that existed before this request.
      const orderWasAlreadyPresent = await this.orderModel
        .countDocuments({
          quotationId: quotation._id,
          _id: { $ne: order._id },
        })
        .exec();

      if (!orderWasAlreadyPresent && !order.shipmentId) {
        // Keep the order if a shipment was already created.
        // A retry can then safely complete the link.
        await this.orderModel
          .deleteOne({
            _id: order._id,
            shipmentId: { $exists: false },
          })
          .exec();
      }

      throw error;
    }

    return this.orderModel
      .findById(order._id)
      .populate('branchId')
      .populate('quotationId')
      .populate('shipmentId')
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
      .populate('shipmentId')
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
      .populate('shipmentId')
      .populate('createdBy', 'name email role')
      .exec();

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }
}

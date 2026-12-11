import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';

import type { ShipmentStatus } from '@moveera/shared';

import {
  Shipment,
  ShipmentDocument,
} from './schemas/shipment.schema';

import { BranchesService } from '../branches/branches.service';
import { UsersService } from '../users/users.service';
import { UserDocument } from '../users/schemas/user.schema';

import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateShipmentDto } from './dto/update-shipment.dto';

const ALL_STATUSES: ShipmentStatus[] = [
  'QUOTATION_REQUESTED',
  'QUOTATION_PREPARED',
  'ORDER_CONFIRMED',
  'RECEIVED_AT_CHINA_WAREHOUSE',
  'PROCESSING',
  'IN_TRANSIT',
  'ARRIVED_IN_BANGLADESH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'DELAYED',
  'RETURNED',
  'HELD',
  'FAILED_DELIVERY',
];

const STAFF_STATUSES: ShipmentStatus[] = [
  'RECEIVED_AT_CHINA_WAREHOUSE',
  'PROCESSING',
  'IN_TRANSIT',
  'ARRIVED_IN_BANGLADESH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELAYED',
  'RETURNED',
  'HELD',
  'FAILED_DELIVERY',
];

const ALLOWED_STATUS_TRANSITIONS: Record<
  ShipmentStatus,
  readonly ShipmentStatus[]
> = {
  QUOTATION_REQUESTED: ['QUOTATION_PREPARED', 'CANCELLED'],
  QUOTATION_PREPARED: ['ORDER_CONFIRMED', 'CANCELLED'],
  ORDER_CONFIRMED: ['RECEIVED_AT_CHINA_WAREHOUSE', 'CANCELLED'],
  RECEIVED_AT_CHINA_WAREHOUSE: [
    'PROCESSING',
    'DELAYED',
    'HELD',
    'CANCELLED',
  ],
  PROCESSING: ['IN_TRANSIT', 'DELAYED', 'HELD', 'CANCELLED'],
  IN_TRANSIT: [
    'ARRIVED_IN_BANGLADESH',
    'DELAYED',
    'HELD',
    'RETURNED',
  ],
  ARRIVED_IN_BANGLADESH: [
    'OUT_FOR_DELIVERY',
    'DELAYED',
    'HELD',
    'RETURNED',
  ],
  OUT_FOR_DELIVERY: [
    'DELIVERED',
    'FAILED_DELIVERY',
    'DELAYED',
    'HELD',
    'RETURNED',
  ],
  DELIVERED: [],
  CANCELLED: [],
  DELAYED: [
    'PROCESSING',
    'IN_TRANSIT',
    'ARRIVED_IN_BANGLADESH',
    'OUT_FOR_DELIVERY',
    'HELD',
    'RETURNED',
    'CANCELLED',
  ],
  RETURNED: [],
  HELD: [
    'PROCESSING',
    'IN_TRANSIT',
    'ARRIVED_IN_BANGLADESH',
    'OUT_FOR_DELIVERY',
    'DELAYED',
    'RETURNED',
    'CANCELLED',
  ],
  FAILED_DELIVERY: [
    'OUT_FOR_DELIVERY',
    'DELAYED',
    'HELD',
    'RETURNED',
  ],
};

@Injectable()
export class ShipmentsService {
  constructor(
    @InjectModel(Shipment.name)
    private readonly shipmentModel: Model<ShipmentDocument>,
    private readonly branchesService: BranchesService,
    private readonly usersService: UsersService,
  ) {}

  private getReferenceId(value: unknown): string {
    if (value instanceof Types.ObjectId) {
      return value.toHexString();
    }

    if (typeof value === 'string') {
      return value;
    }

    if (
      value !== null &&
      typeof value === 'object' &&
      '_id' in value
    ) {
      return this.getReferenceId(
        (value as { _id: unknown })._id,
      );
    }

    throw new BadRequestException(
      'Unable to resolve a shipment reference ID',
    );
  }

  private getAccessibleBranchIds(actor: UserDocument): string[] {
    return actor.branchIds.map((id) => id.toString());
  }

  private getAccessFilter(actor: UserDocument) {
    if (actor.role === 'ADMIN_OWNER') {
      return {};
    }

    const branchIds = this.getAccessibleBranchIds(actor);

    return {
      $or: [
        { originBranchId: { $in: branchIds } },
        { destinationBranchId: { $in: branchIds } },
      ],
    };
  }

  private async generateTrackingNumber(): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const date = new Date()
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, '');

      const suffix = randomBytes(4)
        .toString('hex')
        .toUpperCase();

      const trackingNumber = `MVR-${date}-${suffix}`;

      const existing = await this.shipmentModel
        .exists({ trackingNumber })
        .exec();

      if (!existing) {
        return trackingNumber;
      }
    }

    throw new BadRequestException(
      'Unable to generate a tracking number. Please try again.',
    );
  }

  private async validateBranches(
    originBranchId: string,
    destinationBranchId: string,
    actor: UserDocument,
  ) {
    const origin = await this.branchesService.findById(originBranchId);
    const destination =
      await this.branchesService.findById(destinationBranchId);

    if (!origin.isActive || !destination.isActive) {
      throw new BadRequestException(
        'Both shipment branches must be active',
      );
    }

    if (
      actor.role !== 'ADMIN_OWNER' &&
      !this.getAccessibleBranchIds(actor).includes(originBranchId)
    ) {
      throw new ForbiddenException(
        'You can only create shipments from your assigned branches',
      );
    }
  }

  async create(
    data: CreateShipmentDto,
    actor: UserDocument,
  ): Promise<ShipmentDocument> {
    await this.validateBranches(
      data.originBranchId,
      data.destinationBranchId,
      actor,
    );

    const trackingNumber = await this.generateTrackingNumber();

    return this.shipmentModel.create({
      ...data,
      trackingNumber,
      originBranchId: new Types.ObjectId(data.originBranchId),
      destinationBranchId: new Types.ObjectId(data.destinationBranchId),
      declaredValue: data.declaredValue ?? 0,
      status: 'QUOTATION_REQUESTED',
      createdBy: actor._id,
      statusHistory: [
        {
          status: 'QUOTATION_REQUESTED',
          updatedBy: actor._id,
          note: 'Shipment created',
          changedAt: new Date(),
        },
      ],
    });
  }

  async findAll(actor: UserDocument): Promise<ShipmentDocument[]> {
    return this.shipmentModel
      .find(this.getAccessFilter(actor))
      .populate('originBranchId', 'name code city')
      .populate('destinationBranchId', 'name code city')
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .exec();
  }

  // Public tracking lookup.
  // Only returns customer-safe shipment information.
  async trackPublic(trackingNumber: string) {
    const normalizedTrackingNumber = trackingNumber
      .trim()
      .toUpperCase();

    const shipment = await this.shipmentModel
      .findOne({
        trackingNumber: normalizedTrackingNumber,
      })
      .select(
        'trackingNumber status originBranchId destinationBranchId createdAt updatedAt statusHistory',
      )
      .populate('originBranchId', 'name code city')
      .populate('destinationBranchId', 'name code city')
      .exec();

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    const origin = shipment.originBranchId as unknown as {
      name: string;
      code: string;
      city?: string;
    };

    const destination = shipment.destinationBranchId as unknown as {
      name: string;
      code: string;
      city?: string;
    };

    return {
      trackingNumber: shipment.trackingNumber,
      status: shipment.status,
      origin: origin
        ? {
            name: origin.name,
            code: origin.code,
            city: origin.city,
          }
        : null,
      destination: destination
        ? {
            name: destination.name,
            code: destination.code,
            city: destination.city,
          }
        : null,
      createdAt: shipment.createdAt,
      updatedAt: shipment.updatedAt,
      statusHistory: shipment.statusHistory.map((entry) => ({
        status: entry.status,
        changedAt: entry.changedAt,
      })),
    };
  }

  async findById(
    id: string,
    actor: UserDocument,
  ): Promise<ShipmentDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Shipment not found');
    }

    const shipment = await this.shipmentModel
      .findOne({
        _id: id,
        ...this.getAccessFilter(actor),
      })
      .populate('originBranchId', 'name code city')
      .populate('destinationBranchId', 'name code city')
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('statusHistory.updatedBy', 'name')
      .exec();

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    return shipment;
  }

  async update(
    id: string,
    data: UpdateShipmentDto,
    actor: UserDocument,
  ): Promise<ShipmentDocument> {
    // Staff cannot edit general shipment information.
    // They can only update operational statuses.
    if (actor.role === 'STAFF') {
      throw new ForbiddenException(
        'Staff can only update shipment statuses and operational notes',
      );
    }

    const shipment = await this.findById(id, actor);

    const {
      status,
      assignedTo,
      originBranchId,
      destinationBranchId,
      ...editableData
    } = data;

    if (status !== undefined) {
      throw new BadRequestException(
        'Use the dedicated shipment status endpoint',
      );
    }

    if (assignedTo !== undefined) {
      const assignedUser = await this.usersService.findById(assignedTo);

      if (
        !assignedUser ||
        !assignedUser.isActive ||
        assignedUser.role !== 'STAFF'
      ) {
        throw new BadRequestException(
          'Assigned user must be an active Staff account',
        );
      }

      const shipmentBranchIds = [
        this.getReferenceId(shipment.originBranchId),
        this.getReferenceId(shipment.destinationBranchId),
      ];

      const sharesBranch = assignedUser.branchIds.some((branchId) =>
        shipmentBranchIds.includes(branchId.toString()),
      );

      if (!sharesBranch) {
        throw new BadRequestException(
          'Assigned Staff must belong to a shipment branch',
        );
      }

      shipment.assignedTo = assignedUser._id;
    }

    const nextOriginId =
      originBranchId ??
      this.getReferenceId(shipment.originBranchId);

    const nextDestinationId =
      destinationBranchId ??
      this.getReferenceId(shipment.destinationBranchId);

    if (originBranchId || destinationBranchId) {
      await this.validateBranches(
        nextOriginId,
        nextDestinationId,
        actor,
      );

      shipment.originBranchId = new Types.ObjectId(nextOriginId);
      shipment.destinationBranchId =
        new Types.ObjectId(nextDestinationId);
    }

    Object.assign(shipment, editableData);

    await shipment.save();

    return this.findById(id, actor);
  }

  async updateStatus(
    id: string,
    status: ShipmentStatus,
    note: string | undefined,
    actor: UserDocument,
  ): Promise<ShipmentDocument> {
    const shipment = await this.findById(id, actor);

    if (!ALL_STATUSES.includes(status)) {
      throw new BadRequestException('Invalid shipment status');
    }

    if (
      actor.role === 'STAFF' &&
      !STAFF_STATUSES.includes(status)
    ) {
      throw new ForbiddenException(
        'Staff can only update operational shipment statuses',
      );
    }

    const allowedNextStatuses =
      ALLOWED_STATUS_TRANSITIONS[shipment.status];

    if (!allowedNextStatuses.includes(status)) {
      throw new BadRequestException(
        `Shipment cannot transition from ${shipment.status} to ${status}`,
      );
    }

    shipment.status = status;

    shipment.statusHistory.push({
      status,
      updatedBy: actor._id,
      note: note?.trim() || undefined,
      changedAt: new Date(),
    });

    await shipment.save();

    return this.findById(id, actor);
  }
}

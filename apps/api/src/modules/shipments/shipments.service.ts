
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
  getAllowedNextStatuses,
  type ShipmentStatus,
  type ChinaWarehouseStatus,
} from '@moveera/shared';

import {
  Shipment,
  ShipmentDocument,
} from './schemas/shipment.schema';

import { BranchesService } from '../branches/branches.service';
import { UsersService } from '../users/users.service';
import { SettingsService } from '../settings/settings.service';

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

const EXCEPTION_STATUSES: ShipmentStatus[] = [
  'DELAYED',
  'HELD',
  'RETURNED',
  'FAILED_DELIVERY',
];

const CHINA_WAREHOUSE_STATUSES: ChinaWarehouseStatus[] = [
  'EXPECTED',
  'RECEIVED',
  'INSPECTION',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
];

const CHINA_WAREHOUSE_TRANSITIONS: Record<
  ChinaWarehouseStatus,
  ChinaWarehouseStatus[]
> = {
  EXPECTED: ['RECEIVED'],
  RECEIVED: ['INSPECTION'],
  INSPECTION: ['READY_FOR_DISPATCH'],
  READY_FOR_DISPATCH: ['INSPECTION', 'DISPATCHED'],
  DISPATCHED: [],
};

@Injectable()
export class ShipmentsService {
  constructor(
    @InjectModel(Shipment.name)
    private readonly shipmentModel: Model<ShipmentDocument>,
    private readonly branchesService: BranchesService,
    private readonly usersService: UsersService,
    private readonly settingsService: SettingsService,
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
    return (actor.branchIds || []).map((id) =>
      this.getReferenceId(id),
    );
  }

  
  private getAccessFilter(actor: UserDocument) {
    if (actor.role === 'ADMIN_OWNER') {
      return {};
    }

    const branchIds = this.getAccessibleBranchIds(actor)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    return {
      $or: [
        {
          originBranchId: {
            $in: branchIds,
          },
        },
        {
          destinationBranchId: {
            $in: branchIds,
          },
        },
      ],
    };
  }


  private async getChinaWarehouseBranch() {
    return this.branchesService.findChinaWarehouse();
  }

  private async isChinaWarehouseOrigin(
    originBranchId: unknown,
  ): Promise<boolean> {
    try {
      const warehouse = await this.getChinaWarehouseBranch();

      return (
        this.getReferenceId(originBranchId) ===
        this.getReferenceId(warehouse._id)
      );
    } catch (error) {
      if (error instanceof NotFoundException) {
        return false;
      }

      throw error;
    }
  }

  private async assertChinaWarehouseAccess(
    actor: UserDocument,
    warehouseBranchId: string,
  ) {
    if (actor.role === 'ADMIN_OWNER') {
      return;
    }

    const assignedBranchIds = this.getAccessibleBranchIds(actor);

    if (!assignedBranchIds.includes(warehouseBranchId)) {
      throw new ForbiddenException(
        'You must be assigned to the China Warehouse branch to access this workflow',
      );
    }
  }

  private async assertWarehouseShipment(
    shipment: ShipmentDocument,
    actor: UserDocument,
  ) {
    const warehouse = await this.getChinaWarehouseBranch();

    const warehouseBranchId = this.getReferenceId(warehouse._id);

    const originBranchId = this.getReferenceId(
      shipment.originBranchId,
    );

    if (originBranchId !== warehouseBranchId) {
      throw new BadRequestException(
        'This shipment does not originate from the designated China Warehouse branch',
      );
    }

    await this.assertChinaWarehouseAccess(
      actor,
      warehouseBranchId,
    );

    return warehouseBranchId;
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
    if (
      !Types.ObjectId.isValid(originBranchId) ||
      !Types.ObjectId.isValid(destinationBranchId)
    ) {
      throw new BadRequestException('Invalid shipment branch ID.');
    }

    if (originBranchId === destinationBranchId) {
      throw new BadRequestException(
        'Origin and destination branches must be different',
      );
    }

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
      destinationBranchId: new Types.ObjectId(
        data.destinationBranchId,
      ),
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

  /**
   * Creates a shipment from a confirmed order.
   * Orders originating from the designated China Warehouse
   * branch enter the warehouse workflow as EXPECTED.
   */
  async createFromConfirmedOrder(
    data: {
      orderId: string;
      senderPhone: string;
      senderEmail?: string;
      originBranchId: string;
      destinationBranchId: string;
      receiverName: string;
      receiverPhone: string;
      receiverEmail?: string;
      packageDescription: string;
      weightKg: number;
      declaredValue: number;
      internalNotes?: string;
    },
    actor: UserDocument,
  ): Promise<ShipmentDocument> {
    if (!Types.ObjectId.isValid(data.orderId)) {
      throw new BadRequestException('Invalid order ID.');
    }

    const orderId = new Types.ObjectId(data.orderId);

    const existingShipment = await this.shipmentModel
      .findOne({ orderId })
      .exec();

    if (existingShipment) {
      return existingShipment;
    }

    await this.validateBranches(
      data.originBranchId,
      data.destinationBranchId,
      actor,
    );

    if (!data.senderPhone?.trim()) {
      throw new BadRequestException('Sender phone is required.');
    }

    if (!data.receiverName?.trim() || !data.receiverPhone?.trim()) {
      throw new BadRequestException(
        'Receiver name and phone are required.',
      );
    }

    if (
      !Number.isFinite(data.weightKg) ||
      data.weightKg < 0.01 ||
      data.weightKg > 100000
    ) {
      throw new BadRequestException(
        'Package weight must be between 0.01 and 100000 kg.',
      );
    }

    if (!data.packageDescription?.trim()) {
      throw new BadRequestException(
        'Package description is required.',
      );
    }

    const trackingNumber = await this.generateTrackingNumber();

    const isWarehouseShipment = await this.isChinaWarehouseOrigin(
      data.originBranchId,
    );

    const now = new Date();

    try {
      return await this.shipmentModel.create({
        orderId,
        trackingNumber,
        senderName: 'MOVEERA Limited',
        senderPhone: data.senderPhone.trim(),
        senderEmail: data.senderEmail?.trim() || undefined,
        receiverName: data.receiverName.trim(),
        receiverPhone: data.receiverPhone.trim(),
        receiverEmail: data.receiverEmail?.trim() || undefined,
        originBranchId: new Types.ObjectId(data.originBranchId),
        destinationBranchId: new Types.ObjectId(
          data.destinationBranchId,
        ),
        packageDescription: data.packageDescription.trim(),
        weightKg: data.weightKg,
        declaredValue: data.declaredValue ?? 0,
        status: 'ORDER_CONFIRMED',
        internalNotes: data.internalNotes?.trim() || undefined,
        createdBy: actor._id,
        statusHistory: [
          {
            status: 'ORDER_CONFIRMED',
            updatedBy: actor._id,
            note: 'Shipment created from confirmed order',
            changedAt: now,
          },
        ],
        ...(isWarehouseShipment
          ? {
              chinaWarehouseStatus: 'EXPECTED',
              chinaWarehouseHistory: [
                {
                  status: 'EXPECTED',
                  updatedBy: actor._id,
                  note: 'Order confirmed; awaiting physical arrival at China warehouse.',
                  changedAt: now,
                },
              ],
            }
          : {}),
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        const duplicate = await this.shipmentModel
          .findOne({ orderId })
          .exec();

        if (duplicate) {
          return duplicate;
        }
      }

      throw error;
    }
  }

 
async findAll(actor: UserDocument): Promise<ShipmentDocument[]> {
  const filter = this.getAccessFilter(actor);

  console.log('========== SHIPMENT DEBUG ==========');
  console.log('Actor ID:', actor._id);
  console.log('Actor role:', actor.role);
  console.log('Actor branchIds:', actor.branchIds);
  console.log('Access filter:', JSON.stringify(filter));

  console.log('Database:', this.shipmentModel.db.name);
  console.log('Host:', this.shipmentModel.db.host);
  console.log('Collection:', this.shipmentModel.collection.name);

  const total = await this.shipmentModel.collection.countDocuments();

  const dhakaId = new Types.ObjectId(
    '6b1b79f98a4e53396c061122',
  );

  const rawDestinationCount =
    await this.shipmentModel.collection.countDocuments({
      destinationBranchId: dhakaId,
    });

  const rawOriginCount =
    await this.shipmentModel.collection.countDocuments({
      originBranchId: dhakaId,
    });

  const mongooseCount =
    await this.shipmentModel.countDocuments(filter);

  console.log('Total shipments:', total);
  console.log('Raw Dhaka destination count:', rawDestinationCount);
  console.log('Raw Dhaka origin count:', rawOriginCount);
  console.log('Mongoose filtered count:', mongooseCount);
  console.log('====================================');

  return this.shipmentModel
    .find(filter)
    .populate('originBranchId', 'name code city')
    .populate('destinationBranchId', 'name code city')
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email')
    .sort({ createdAt: -1 })
    .exec();
}


  async findChinaWarehouseShipments(
    actor: UserDocument,
  ): Promise<ShipmentDocument[]> {
    const warehouse = await this.getChinaWarehouseBranch();

    const warehouseBranchId = this.getReferenceId(warehouse._id);

    const filter = {
      originBranchId: new Types.ObjectId(warehouseBranchId),
      ...this.getAccessFilter(actor),
      chinaWarehouseStatus: {
        $in: CHINA_WAREHOUSE_STATUSES,
      },
    };

    return this.shipmentModel
      .find(filter)
      .populate('originBranchId', 'name code city')
      .populate('destinationBranchId', 'name code city')
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('chinaWarehouseHistory.updatedBy', 'name')
      .sort({ updatedAt: -1 })
      .exec();
  }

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
      .populate('chinaWarehouseHistory.updatedBy', 'name')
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

    const routeChanged =
      originBranchId !== undefined ||
      destinationBranchId !== undefined;

    if (routeChanged) {
      const isWarehouseLinked =
        !!shipment.chinaWarehouseStatus ||
        (await this.isChinaWarehouseOrigin(shipment.originBranchId));

      if (isWarehouseLinked) {
        throw new BadRequestException(
          'The route of a China Warehouse shipment cannot be changed through the regular shipment update endpoint.',
        );
      }
    }

    const nextOriginId =
      originBranchId ??
      this.getReferenceId(shipment.originBranchId);

    const nextDestinationId =
      destinationBranchId ??
      this.getReferenceId(shipment.destinationBranchId);

    if (routeChanged) {
      await this.validateBranches(
        nextOriginId,
        nextDestinationId,
        actor,
      );

      shipment.originBranchId = new Types.ObjectId(nextOriginId);

      shipment.destinationBranchId =
        new Types.ObjectId(nextDestinationId);
    }

    const shipmentBranchIds = [
      nextOriginId,
      nextDestinationId,
    ];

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

      const sharesBranch = assignedUser.branchIds.some((branchId) =>
        shipmentBranchIds.includes(branchId.toString()),
      );

      if (!sharesBranch) {
        throw new BadRequestException(
          'Assigned Staff must belong to a shipment branch',
        );
      }

      shipment.assignedTo = assignedUser._id;
    } else if (routeChanged && shipment.assignedTo) {
      const currentAssignedId = this.getReferenceId(
        shipment.assignedTo,
      );

      const currentAssignedUser =
        await this.usersService.findById(currentAssignedId);

      const stillEligible =
        !!currentAssignedUser &&
        currentAssignedUser.isActive &&
        currentAssignedUser.role === 'STAFF' &&
        currentAssignedUser.branchIds.some((branchId) =>
          shipmentBranchIds.includes(branchId.toString()),
        );

      if (!stillEligible) {
        shipment.set('assignedTo', null);
      }
    }

    Object.assign(shipment, editableData);

    await shipment.save();

    return this.findById(id, actor);
  }

  async updateChinaWarehouseStatus(
    id: string,
    status: Exclude<ChinaWarehouseStatus, 'EXPECTED'>,
    note: string,
    actor: UserDocument,
  ): Promise<ShipmentDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Shipment not found');
    }

    if (!CHINA_WAREHOUSE_STATUSES.includes(status)) {
      throw new BadRequestException(
        'Invalid China Warehouse status',
      );
    }

    if (!note?.trim()) {
      throw new BadRequestException(
        'A note is required for every China Warehouse update',
      );
    }

    if (note.trim().length > 500) {
      throw new BadRequestException(
        'Warehouse note cannot exceed 500 characters',
      );
    }

    const shipment = await this.findById(id, actor);

    // Global Staff permission setting.
    // Managers and Admin Owners are not affected.
    if (actor.role === 'STAFF') {
      const operationalSettings =
        await this.settingsService.getSettings();

      if (!operationalSettings.allowStaffShipmentStatusUpdates) {
        throw new ForbiddenException(
          'Shipment status updates are currently disabled for Staff by an administrator.',
        );
      }
    }

    await this.assertWarehouseShipment(shipment, actor);

    const currentStatus = shipment.chinaWarehouseStatus;

    if (!currentStatus) {
      throw new BadRequestException(
        'This shipment has no China Warehouse workflow record. Existing shipments must be initialized before warehouse updates.',
      );
    }

    const allowedNextStatuses =
      CHINA_WAREHOUSE_TRANSITIONS[currentStatus];

    if (!allowedNextStatuses.includes(status)) {
      throw new BadRequestException(
        `China Warehouse shipment cannot transition from ${currentStatus} to ${status}`,
      );
    }

    const now = new Date();

    let nextShipmentStatus: ShipmentStatus | undefined;

    if (status === 'RECEIVED') {
      nextShipmentStatus = 'RECEIVED_AT_CHINA_WAREHOUSE';
    } else if (
      status === 'INSPECTION' &&
      shipment.status === 'RECEIVED_AT_CHINA_WAREHOUSE'
    ) {
      nextShipmentStatus = 'PROCESSING';
    } else if (status === 'DISPATCHED') {
      nextShipmentStatus = 'IN_TRANSIT';
    }

    if (nextShipmentStatus) {
      const allowedShipmentStatuses = getAllowedNextStatuses(
        shipment.status,
        shipment.statusHistory,
      );

      if (!allowedShipmentStatuses.includes(nextShipmentStatus)) {
        throw new BadRequestException(
          `The shipment lifecycle does not allow ${nextShipmentStatus} from ${shipment.status}. Resolve the shipment lifecycle status before updating the warehouse stage.`,
        );
      }

      shipment.status = nextShipmentStatus;

      shipment.statusHistory.push({
        status: nextShipmentStatus,
        updatedBy: actor._id,
        note: `Automatically synchronized from China Warehouse stage: ${status}. ${note.trim()}`,
        changedAt: now,
      });
    }

    shipment.chinaWarehouseStatus = status;

    shipment.chinaWarehouseHistory.push({
      status,
      updatedBy: actor._id,
      note: note.trim(),
      changedAt: now,
    });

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

    const operationalSettings =
      await this.settingsService.getSettings();

    // Global Staff permission setting.
    if (
      actor.role === 'STAFF' &&
      !operationalSettings.allowStaffShipmentStatusUpdates
    ) {
      throw new ForbiddenException(
        'Shipment status updates are currently disabled for Staff by an administrator.',
      );
    }

    // Require notes for exceptional shipment statuses.
    if (
      operationalSettings.requireShipmentStatusNoteForExceptions &&
      EXCEPTION_STATUSES.includes(status) &&
      !note?.trim()
    ) {
      throw new BadRequestException(
        `A note is required when changing shipment status to ${status}.`,
      );
    }

    if (
      actor.role === 'STAFF' &&
      !STAFF_STATUSES.includes(status)
    ) {
      throw new ForbiddenException(
        'Staff can only update operational shipment statuses',
      );
    }

    const isWarehouseOrigin = await this.isChinaWarehouseOrigin(
      shipment.originBranchId,
    );

    const isWarehouseLinked =
      isWarehouseOrigin || !!shipment.chinaWarehouseStatus;

    // China Warehouse STAFF must use the dedicated workflow.
    if (actor.role === 'STAFF' && isWarehouseLinked) {
      const warehouse = await this.getChinaWarehouseBranch();

      const warehouseBranchId = this.getReferenceId(warehouse._id);

      const isChinaWarehouseStaff =
        this.getAccessibleBranchIds(actor).includes(warehouseBranchId);

      if (isChinaWarehouseStaff) {
        throw new ForbiddenException(
          'China Warehouse Staff must update this shipment through the China Warehouse workflow.',
        );
      }
    }

    if (isWarehouseLinked) {
      if (status === 'RECEIVED_AT_CHINA_WAREHOUSE') {
        throw new BadRequestException(
          'Use the China Warehouse workflow to record physical receipt.',
        );
      }

      if (
        status === 'PROCESSING' &&
        ![
          'INSPECTION',
          'READY_FOR_DISPATCH',
          'DISPATCHED',
        ].includes(shipment.chinaWarehouseStatus || '')
      ) {
        throw new BadRequestException(
          'This shipment must enter the China Warehouse inspection workflow before processing.',
        );
      }

      if (
        status === 'IN_TRANSIT' &&
        shipment.chinaWarehouseStatus !== 'DISPATCHED'
      ) {
        throw new BadRequestException(
          'This shipment must be dispatched from the China Warehouse before entering transit.',
        );
      }
    }

    const allowedNextStatuses = getAllowedNextStatuses(
      shipment.status,
      shipment.statusHistory,
    );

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

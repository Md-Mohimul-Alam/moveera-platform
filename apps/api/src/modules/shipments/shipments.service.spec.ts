
import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import { ShipmentsService } from './shipments.service';
import { ShipmentDocument } from './schemas/shipment.schema';
import { UserDocument } from '../users/schemas/user.schema';

describe('ShipmentsService permissions and China Warehouse workflow', () => {
  const warehouseBranchId = '507f1f77bcf86cd799439011';
  const otherBranchId = '507f1f77bcf86cd799439012';
  const shipmentId = '507f1f77bcf86cd799439013';
  const actorId = '507f1f77bcf86cd799439014';

  let service: ShipmentsService;

  let branchesService: {
    findChinaWarehouse: jest.Mock;
  };

  let settingsService: {
    getSettings: jest.Mock;
  };

  let shipment: any;

  const createActor = (
    role: 'ADMIN_OWNER' | 'BRANCH_MANAGER' | 'STAFF',
    branchIds: string[],
  ) =>
    ({
      _id: actorId,
      role,
      branchIds,
    }) as unknown as UserDocument;

  const createShipment = (options: {
    originBranchId: string;
    chinaWarehouseStatus?: string;
    status?: string;
  }) => ({
    _id: shipmentId,
    originBranchId: options.originBranchId,
    destinationBranchId: otherBranchId,
    status: options.status ?? 'PROCESSING',
    chinaWarehouseStatus: options.chinaWarehouseStatus,
    statusHistory: [
      { status: options.status ?? 'PROCESSING' },
    ],
    chinaWarehouseHistory: [],
    save: jest.fn().mockResolvedValue(undefined),
  });

  beforeEach(() => {
    jest.clearAllMocks();

    branchesService = {
      findChinaWarehouse: jest.fn().mockResolvedValue({
        _id: warehouseBranchId,
      }),
    };

    settingsService = {
      getSettings: jest.fn().mockResolvedValue({
        allowStaffShipmentStatusUpdates: true,
        requireShipmentStatusNoteForExceptions: true,
      }),
    };

    service = new ShipmentsService(
      {} as any,
      branchesService as any,
      {} as any,
      settingsService as any,
    );

    shipment = createShipment({
      originBranchId: otherBranchId,
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );
  });

  // ============================================================
  // GENERIC SHIPMENT STATUS PERMISSION TESTS
  // ============================================================

  it('blocks China Warehouse STAFF from generic status updates', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'DISPATCHED',
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await expect(
      service.updateStatus(
        shipmentId,
        'IN_TRANSIT',
        'Shipment dispatched',
        actor,
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(shipment.save).not.toHaveBeenCalled();
  });

  it('blocks China Warehouse STAFF even when assigned to multiple branches', async () => {
    const actor = createActor('STAFF', [
      warehouseBranchId,
      otherBranchId,
    ]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'DISPATCHED',
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await expect(
      service.updateStatus(
        shipmentId,
        'IN_TRANSIT',
        'Shipment dispatched',
        actor,
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(shipment.save).not.toHaveBeenCalled();
  });

  it('allows ordinary STAFF to update non-China shipments', async () => {
    const actor = createActor('STAFF', [otherBranchId]);

    shipment = createShipment({
      originBranchId: otherBranchId,
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateStatus(
      shipmentId,
      'IN_TRANSIT',
      'Shipment is in transit',
      actor,
    );

    expect(shipment.status).toBe('IN_TRANSIT');
    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('does not apply the China STAFF restriction to other STAFF on China shipments', async () => {
    const actor = createActor('STAFF', [otherBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'DISPATCHED',
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateStatus(
      shipmentId,
      'IN_TRANSIT',
      'Shipment is in transit',
      actor,
    );

    expect(shipment.status).toBe('IN_TRANSIT');
    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('allows BRANCH_MANAGER to use the normal status workflow', async () => {
    const actor = createActor('BRANCH_MANAGER', []);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'DISPATCHED',
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateStatus(
      shipmentId,
      'IN_TRANSIT',
      'Manager status update',
      actor,
    );

    expect(shipment.status).toBe('IN_TRANSIT');
    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('allows ADMIN_OWNER full status access', async () => {
    const actor = createActor('ADMIN_OWNER', []);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'DISPATCHED',
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateStatus(
      shipmentId,
      'IN_TRANSIT',
      'Admin status update',
      actor,
    );

    expect(shipment.status).toBe('IN_TRANSIT');
    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  // ============================================================
  // OPERATIONAL SETTINGS TESTS
  // ============================================================

  it('blocks STAFF generic status updates when disabled in settings', async () => {
    const actor = createActor('STAFF', [otherBranchId]);

    settingsService.getSettings.mockResolvedValue({
      allowStaffShipmentStatusUpdates: false,
      requireShipmentStatusNoteForExceptions: true,
    });

    await expect(
      service.updateStatus(
        shipmentId,
        'IN_TRANSIT',
        'Shipment dispatched',
        actor,
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(shipment.save).not.toHaveBeenCalled();
  });

  it('blocks STAFF China Warehouse updates when disabled in settings', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'EXPECTED',
      status: 'ORDER_CONFIRMED',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    settingsService.getSettings.mockResolvedValue({
      allowStaffShipmentStatusUpdates: false,
      requireShipmentStatusNoteForExceptions: true,
    });

    await expect(
      service.updateChinaWarehouseStatus(
        shipmentId,
        'RECEIVED',
        'Parcel received',
        actor,
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(shipment.save).not.toHaveBeenCalled();
  });

  it('requires a note for exception statuses when enabled', async () => {
    const actor = createActor('BRANCH_MANAGER', []);

    settingsService.getSettings.mockResolvedValue({
      allowStaffShipmentStatusUpdates: true,
      requireShipmentStatusNoteForExceptions: true,
    });

    await expect(
      service.updateStatus(
        shipmentId,
        'DELAYED',
        '   ',
        actor,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(shipment.save).not.toHaveBeenCalled();
  });

  it('allows exception status updates without a note when disabled', async () => {
    const actor = createActor('BRANCH_MANAGER', []);

    settingsService.getSettings.mockResolvedValue({
      allowStaffShipmentStatusUpdates: true,
      requireShipmentStatusNoteForExceptions: false,
    });

    await service.updateStatus(
      shipmentId,
      'DELAYED',
      undefined,
      actor,
    );

    expect(shipment.status).toBe('DELAYED');
    expect(shipment.statusHistory[1].note).toBeUndefined();
    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  // ============================================================
  // CHINA WAREHOUSE WORKFLOW TESTS
  // ============================================================

  it('records RECEIVED and synchronizes the public shipment status', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'EXPECTED',
      status: 'ORDER_CONFIRMED',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateChinaWarehouseStatus(
      shipmentId,
      'RECEIVED',
      '  Parcel received at China warehouse  ',
      actor,
    );

    expect(shipment.chinaWarehouseStatus).toBe('RECEIVED');
    expect(shipment.status).toBe('RECEIVED_AT_CHINA_WAREHOUSE');

    expect(shipment.chinaWarehouseHistory).toHaveLength(1);

    expect(shipment.chinaWarehouseHistory[0]).toMatchObject({
      status: 'RECEIVED',
      updatedBy: actor._id,
      note: 'Parcel received at China warehouse',
    });

    expect(
      shipment.chinaWarehouseHistory[0].changedAt,
    ).toBeInstanceOf(Date);

    expect(shipment.statusHistory).toHaveLength(2);

    expect(shipment.statusHistory[1]).toMatchObject({
      status: 'RECEIVED_AT_CHINA_WAREHOUSE',
      updatedBy: actor._id,
    });

    expect(shipment.statusHistory[1].note).toContain(
      'Automatically synchronized from China Warehouse stage: RECEIVED.',
    );

    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('records INSPECTION and synchronizes PROCESSING', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'RECEIVED',
      status: 'RECEIVED_AT_CHINA_WAREHOUSE',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateChinaWarehouseStatus(
      shipmentId,
      'INSPECTION',
      'Inspection started',
      actor,
    );

    expect(shipment.chinaWarehouseStatus).toBe('INSPECTION');
    expect(shipment.status).toBe('PROCESSING');

    expect(shipment.chinaWarehouseHistory).toHaveLength(1);

    expect(shipment.chinaWarehouseHistory[0]).toMatchObject({
      status: 'INSPECTION',
      updatedBy: actor._id,
      note: 'Inspection started',
    });

    expect(shipment.statusHistory).toHaveLength(2);

    expect(shipment.statusHistory[1]).toMatchObject({
      status: 'PROCESSING',
      updatedBy: actor._id,
    });

    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('records DISPATCHED and synchronizes IN_TRANSIT', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'READY_FOR_DISPATCH',
      status: 'PROCESSING',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await service.updateChinaWarehouseStatus(
      shipmentId,
      'DISPATCHED',
      'Shipment dispatched from China',
      actor,
    );

    expect(shipment.chinaWarehouseStatus).toBe('DISPATCHED');
    expect(shipment.status).toBe('IN_TRANSIT');

    expect(shipment.chinaWarehouseHistory).toHaveLength(1);

    expect(shipment.chinaWarehouseHistory[0]).toMatchObject({
      status: 'DISPATCHED',
      updatedBy: actor._id,
      note: 'Shipment dispatched from China',
    });

    expect(shipment.statusHistory).toHaveLength(2);

    expect(shipment.statusHistory[1]).toMatchObject({
      status: 'IN_TRANSIT',
      updatedBy: actor._id,
    });

    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid China Warehouse transition', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'EXPECTED',
      status: 'ORDER_CONFIRMED',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await expect(
      service.updateChinaWarehouseStatus(
        shipmentId,
        'INSPECTION',
        'Invalid direct inspection',
        actor,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(shipment.save).not.toHaveBeenCalled();
    expect(shipment.chinaWarehouseStatus).toBe('EXPECTED');
  });

  it('rejects China Warehouse updates from STAFF without warehouse access', async () => {
    const actor = createActor('STAFF', [otherBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'EXPECTED',
      status: 'ORDER_CONFIRMED',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await expect(
      service.updateChinaWarehouseStatus(
        shipmentId,
        'RECEIVED',
        'Unauthorized warehouse update',
        actor,
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(shipment.save).not.toHaveBeenCalled();
    expect(shipment.chinaWarehouseStatus).toBe('EXPECTED');
  });

  it('rejects China Warehouse updates without a note', async () => {
    const actor = createActor('STAFF', [warehouseBranchId]);

    shipment = createShipment({
      originBranchId: warehouseBranchId,
      chinaWarehouseStatus: 'EXPECTED',
      status: 'ORDER_CONFIRMED',
    });

    jest.spyOn(service, 'findById').mockResolvedValue(
      shipment as ShipmentDocument,
    );

    await expect(
      service.updateChinaWarehouseStatus(
        shipmentId,
        'RECEIVED',
        '   ',
        actor,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(shipment.save).not.toHaveBeenCalled();
  });
});

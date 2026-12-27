
export type UserRole =
  | 'ADMIN_OWNER'
  | 'BRANCH_MANAGER'
  | 'STAFF';

export type ShipmentStatus =
  | 'QUOTATION_REQUESTED'
  | 'QUOTATION_PREPARED'
  | 'ORDER_CONFIRMED'
  | 'RECEIVED_AT_CHINA_WAREHOUSE'
  | 'PROCESSING'
  | 'IN_TRANSIT'
  | 'ARRIVED_IN_BANGLADESH'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'DELAYED'
  | 'RETURNED'
  | 'HELD'
  | 'FAILED_DELIVERY';

/**
 * Internal China Warehouse workflow.
 * This is separate from the public ShipmentStatus lifecycle.
 */
export type ChinaWarehouseStatus =
  | 'EXPECTED'
  | 'RECEIVED'
  | 'INSPECTION'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED';

export type DeliveryStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED';

export type WarehousePackageStatus =
  | 'EXPECTED'
  | 'RECEIVED'
  | 'STORED'
  | 'CONSOLIDATED'
  | 'DISPATCHED';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const ALLOWED_STATUS_TRANSITIONS: Record<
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

const EXCEPTION_STATUSES: ShipmentStatus[] = [
  'DELAYED',
  'HELD',
];

export function getAllowedNextStatuses(
  currentStatus: ShipmentStatus,
  statusHistory: readonly { status: ShipmentStatus }[],
): ShipmentStatus[] {
  if (!EXCEPTION_STATUSES.includes(currentStatus)) {
    return [...ALLOWED_STATUS_TRANSITIONS[currentStatus]];
  }

  const previousOperationalStatus = [...statusHistory]
    .reverse()
    .find(
      (entry) => !EXCEPTION_STATUSES.includes(entry.status),
    )?.status;

  if (!previousOperationalStatus) {
    return [];
  }

  const resumeStatuses = ALLOWED_STATUS_TRANSITIONS[
    previousOperationalStatus
  ].filter(
    (nextStatus) => !EXCEPTION_STATUSES.includes(nextStatus),
  );

  const alternateException: ShipmentStatus =
    currentStatus === 'DELAYED' ? 'HELD' : 'DELAYED';

  return [
    ...new Set([
      ...resumeStatuses,
      alternateException,
    ]),
  ];
}

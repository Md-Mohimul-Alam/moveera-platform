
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

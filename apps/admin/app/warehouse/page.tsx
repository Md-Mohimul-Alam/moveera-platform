
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { ChinaWarehouseStatus, ShipmentStatus } from '@moveera/shared';

import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';
import PageHeader from '@/components/PageHeader';

interface Branch {
  _id?: string;
  id?: string;
  name: string;
  code?: string;
  city?: string;
}

interface WarehouseHistory {
  status: ChinaWarehouseStatus;
  note?: string;
  changedAt: string;
  updatedBy?: { name?: string } | string;
}

interface Shipment {
  _id: string;
  trackingNumber: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  originBranchId: Branch | string;
  destinationBranchId: Branch | string;
  packageDescription: string;
  weightKg: number;
  status: ShipmentStatus;
  chinaWarehouseStatus: ChinaWarehouseStatus;
  chinaWarehouseHistory?: WarehouseHistory[];
  createdAt?: string;
  updatedAt?: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

type WarehouseUpdateStatus = Exclude<ChinaWarehouseStatus, 'EXPECTED'>;
type StageFilter = ChinaWarehouseStatus | 'ALL';

const STAGES: {
  status: ChinaWarehouseStatus;
  title: string;
  description: string;
  color: string;
  dot: string;
}[] = [
  {
    status: 'EXPECTED',
    title: 'Expected Arrivals',
    description: 'Awaiting physical receipt',
    color: 'border-slate-300',
    dot: 'bg-slate-400',
  },
  {
    status: 'RECEIVED',
    title: 'Received',
    description: 'Physically received',
    color: 'border-blue-400',
    dot: 'bg-blue-500',
  },
  {
    status: 'INSPECTION',
    title: 'Inspection',
    description: 'Under inspection',
    color: 'border-amber-400',
    dot: 'bg-amber-500',
  },
  {
    status: 'READY_FOR_DISPATCH',
    title: 'Ready for Dispatch',
    description: 'Ready to leave China',
    color: 'border-emerald-400',
    dot: 'bg-emerald-500',
  },
  {
    status: 'DISPATCHED',
    title: 'Dispatched',
    description: 'Departed China warehouse',
    color: 'border-violet-400',
    dot: 'bg-violet-500',
  },
];

const NEXT_STATUSES: Record<ChinaWarehouseStatus, WarehouseUpdateStatus[]> = {
  EXPECTED: ['RECEIVED'],
  RECEIVED: ['INSPECTION'],
  INSPECTION: ['READY_FOR_DISPATCH'],
  READY_FOR_DISPATCH: ['INSPECTION', 'DISPATCHED'],
  DISPATCHED: [],
};

const STATUS_LABELS: Record<ChinaWarehouseStatus, string> = {
  EXPECTED: 'Expected Arrival',
  RECEIVED: 'Received',
  INSPECTION: 'Inspection',
  READY_FOR_DISPATCH: 'Ready for Dispatch',
  DISPATCHED: 'Dispatched',
};

const PUBLIC_STATUS_LABELS: Record<ShipmentStatus, string> = {
  QUOTATION_REQUESTED: 'Quotation Requested',
  QUOTATION_PREPARED: 'Quotation Prepared',
  ORDER_CONFIRMED: 'Order Confirmed',
  RECEIVED_AT_CHINA_WAREHOUSE: 'Received at China Warehouse',
  PROCESSING: 'Processing',
  IN_TRANSIT: 'In Transit',
  ARRIVED_IN_BANGLADESH: 'Arrived in Bangladesh',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  DELAYED: 'Delayed',
  RETURNED: 'Returned',
  HELD: 'Held',
  FAILED_DELIVERY: 'Failed Delivery',
};

const STAGE_STYLES: Record<ChinaWarehouseStatus, string> = {
  EXPECTED: 'bg-slate-100 text-slate-700',
  RECEIVED: 'bg-blue-50 text-blue-700',
  INSPECTION: 'bg-amber-50 text-amber-700',
  READY_FOR_DISPATCH: 'bg-emerald-50 text-emerald-700',
  DISPATCHED: 'bg-violet-50 text-violet-700',
};

function getBranchName(branch: Branch | string | undefined): string {
  if (!branch) return '—';
  if (typeof branch === 'string') return branch;
  return branch.name || '—';
}

function getBranchId(branch: Branch | string | undefined): string {
  if (!branch) return '';
  if (typeof branch === 'string') return branch;
  return branch._id || branch.id || '';
}

function getUserName(user: WarehouseHistory['updatedBy']): string {
  if (!user) return 'System';
  if (typeof user === 'string') return user;
  return user.name || 'Staff';
}

function formatDate(value?: string): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function getActionLabel(status: WarehouseUpdateStatus): string {
  const labels: Record<WarehouseUpdateStatus, string> = {
    RECEIVED: 'Record Receipt',
    INSPECTION: 'Move to Inspection',
    READY_FOR_DISPATCH: 'Mark Ready',
    DISPATCHED: 'Confirm Dispatch',
  };

  return labels[status];
}

function getActionDescription(status: WarehouseUpdateStatus): string {
  const descriptions: Record<WarehouseUpdateStatus, string> = {
    RECEIVED:
      'Confirm that this package has physically arrived at the China warehouse.',
    INSPECTION:
      'Confirm that this package has entered the inspection process.',
    READY_FOR_DISPATCH:
      'Confirm that inspection is complete and this package is ready for dispatch.',
    DISPATCHED:
      'Confirm that this package has physically departed the China warehouse.',
  };

  return descriptions[status];
}

export default function ChinaWarehousePage() {
  const { user } = useAuth();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [expandedShipment, setExpandedShipment] = useState<string | null>(null);

  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [selectedStatus, setSelectedStatus] =
    useState<WarehouseUpdateStatus>('RECEIVED');
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);

  // Admin Owner and China Warehouse Staff can update warehouse stages.
  // Other branch users have view-only access.
  const canUpdateShipment = useCallback(
    (shipment: Shipment): boolean => {
      if (user?.role === 'ADMIN_OWNER') return true;

      const userWithBranches = user as
        | (typeof user & {
            branchIds?: Array<string | { _id?: string; id?: string }>;
          })
        | null
        | undefined;

      const assignedBranchIds = userWithBranches?.branchIds ?? [];
      const warehouseBranchId = getBranchId(shipment.originBranchId);

      return assignedBranchIds.some((branch) => {
        const branchId =
          typeof branch === 'string'
            ? branch
            : branch?._id || branch?.id || '';

        return String(branchId) === warehouseBranchId;
      });
    },
    [user],
  );

  const loadShipments = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await apiRequest<ApiResponse<Shipment[]>>(
        '/shipments/china-warehouse',
      );

      setShipments(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShipments();
  }, [loadShipments]);

  const counts = useMemo(() => {
    const result: Record<ChinaWarehouseStatus, number> = {
      EXPECTED: 0,
      RECEIVED: 0,
      INSPECTION: 0,
      READY_FOR_DISPATCH: 0,
      DISPATCHED: 0,
    };

    shipments.forEach((shipment) => {
      if (shipment.chinaWarehouseStatus in result) {
        result[shipment.chinaWarehouseStatus] += 1;
      }
    });

    return result;
  }, [shipments]);

  const totalWeight = useMemo(
    () =>
      shipments.reduce(
        (total, shipment) => total + (Number(shipment.weightKg) || 0),
        0,
      ),
    [shipments],
  );

  const filteredShipments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return shipments
      .filter((shipment) => {
        const matchesStage =
          stageFilter === 'ALL' ||
          shipment.chinaWarehouseStatus === stageFilter;

        if (!matchesStage) return false;
        if (!query) return true;

        const searchable = [
          shipment.trackingNumber,
          shipment.senderName,
          shipment.senderPhone,
          shipment.receiverName,
          shipment.receiverPhone,
          shipment.packageDescription,
          getBranchName(shipment.destinationBranchId),
          shipment.status,
          shipment.chinaWarehouseStatus,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return searchable.includes(query);
      })
      .sort((a, b) => {
        const dateA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const dateB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return dateB - dateA;
      });
  }, [shipments, search, stageFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredShipments.length / pageSize));

  const paginatedShipments = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredShipments.slice(start, start + pageSize);
  }, [filteredShipments, page, pageSize]);

  const firstItem =
    filteredShipments.length === 0 ? 0 : (page - 1) * pageSize + 1;

  const lastItem = Math.min(page * pageSize, filteredShipments.length);

  const openUpdateModal = (
    shipment: Shipment,
    status: WarehouseUpdateStatus,
  ) => {
    if (!canUpdateShipment(shipment)) {
      setError('You have view-only access to this warehouse shipment.');
      return;
    }

    setSelectedShipment(shipment);
    setSelectedStatus(status);
    setNote('');
    setError('');
    setSuccess('');
  };

  const closeUpdateModal = () => {
    if (updating) return;
    setSelectedShipment(null);
    setNote('');
  };

  const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedShipment) return;

    if (!canUpdateShipment(selectedShipment)) {
      setError('You do not have permission to update this shipment.');
      setSelectedShipment(null);
      return;
    }

    if (!note.trim()) {
      setError('Please enter an operational note.');
      return;
    }

    try {
      setUpdating(true);
      setError('');
      setSuccess('');

      await apiRequest<ApiResponse<Shipment>>(
        `/shipments/${selectedShipment._id}/china-warehouse`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: selectedStatus,
            note: note.trim(),
          }),
        },
      );

      const trackingNumber = selectedShipment.trackingNumber;
      const nextLabel = STATUS_LABELS[selectedStatus];

      setSelectedShipment(null);
      setNote('');
      setSuccess(`${trackingNumber} successfully moved to ${nextLabel}.`);

      await loadShipments();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStageFilter('ALL');
    setPage(1);
  };

  const selectStage = (stage: StageFilter) => {
    setStageFilter(stage);
    setPage(1);
    setExpandedShipment(null);
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#f6f8f6]">
        <AppSidebar role={user?.role} userName={user?.name} />

        <main className="min-h-screen lg:pl-64">
          <PageHeader
            title="China Warehouse"
            section="Operations / China Warehouse"
          />

          <div className="space-y-7 p-5 lg:p-9">
            {error && !selectedShipment && (
              <div className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => setError('')}
                  className="font-bold"
                  aria-label="Dismiss error"
                >
                  ×
                </button>
              </div>
            )}

            {success && (
              <div className="flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <p>✓ {success}</p>
                <button
                  type="button"
                  onClick={() => setSuccess('')}
                  className="font-bold"
                  aria-label="Dismiss success"
                >
                  ×
                </button>
              </div>
            )}

            <section>
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#a68a58]">
                  Warehouse performance
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#26332f]">
                  Operational Overview
                </h2>
                <p className="mt-1 text-xs text-[#8b9691]">
                  Select a stage to filter the shipment register.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                <button
                  type="button"
                  onClick={() => selectStage('ALL')}
                  className={`rounded-xl border p-4 text-left shadow-sm transition ${
                    stageFilter === 'ALL'
                      ? 'border-[#173d35] bg-[#173d35] text-white'
                      : 'border-[#e5e9e6] bg-white text-[#173d35] hover:border-[#9bb3a4]'
                  }`}
                >
                  <p className={`text-xs ${stageFilter === 'ALL' ? 'text-white/70' : 'text-[#829088]'}`}>
                    Total packages
                  </p>
                  <p className="mt-3 text-3xl font-bold tabular-nums">
                    {shipments.length}
                  </p>
                  <p className={`mt-1 text-[10px] ${stageFilter === 'ALL' ? 'text-white/60' : 'text-[#9aa49e]'}`}>
                    All stages
                  </p>
                </button>

                {STAGES.map((stage) => (
                  <button
                    key={stage.status}
                    type="button"
                    onClick={() => selectStage(stage.status)}
                    className={`rounded-xl border border-t-4 ${stage.color} p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                      stageFilter === stage.status
                        ? 'bg-[#edf3ef] ring-2 ring-[#173d35]/15'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#829088]">
                        {stage.title}
                      </p>
                      <span className={`h-2.5 w-2.5 rounded-full ${stage.dot}`} />
                    </div>
                    <p className="mt-3 text-3xl font-bold tabular-nums text-[#173d35]">
                      {counts[stage.status]}
                    </p>
                    <p className="mt-1 text-[10px] text-[#9aa49e]">
                      {stage.description}
                    </p>
                  </button>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-[#e5e9e6] bg-white px-4 py-3 text-xs text-[#829088]">
                <span>
                  <strong className="text-[#26332f]">Total weight:</strong>{' '}
                  {totalWeight.toLocaleString('en-US', {
                    maximumFractionDigits: 2,
                  })}{' '}
                  kg
                </span>
                <span>
                  <strong className="text-[#26332f]">Active workflow:</strong>{' '}
                  {shipments.length - counts.DISPATCHED} packages
                </span>
                <span>
                  <strong className="text-[#26332f]">Dispatched:</strong>{' '}
                  {counts.DISPATCHED} packages
                </span>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#e5e9e6] bg-white shadow-sm">
              <div className="border-b border-[#e5e9e6] px-5 py-5 lg:px-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#a68a58]">
                      Package management
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-[#26332f]">
                      Shipment Register
                    </h2>
                    <p className="mt-1 text-xs text-[#8b9691]">
                      Search, filter and manage warehouse shipments.
                    </p>
                  </div>

                  <span className="text-xs text-[#829088]">
                    {filteredShipments.length} matching records
                  </span>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_130px]">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa49e]">
                      ⌕
                    </span>
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Search tracking number, sender, receiver, phone..."
                      className="w-full rounded-lg border border-[#dce5df] bg-white py-2.5 pl-9 pr-3 text-sm text-[#26332f] outline-none transition placeholder:text-[#aab3ad] focus:border-[#173d35] focus:ring-2 focus:ring-[#173d35]/10"
                    />
                  </div>

                  <select
                    value={stageFilter}
                    onChange={(event) => selectStage(event.target.value as StageFilter)}
                    className="rounded-lg border border-[#dce5df] bg-white px-3 py-2.5 text-sm text-[#53615a] outline-none focus:border-[#173d35]"
                  >
                    <option value="ALL">All warehouse stages</option>
                    {STAGES.map((stage) => (
                      <option key={stage.status} value={stage.status}>
                        {stage.title}
                      </option>
                    ))}
                  </select>

                  <select
                    value={pageSize}
                    onChange={(event) => {
                      setPageSize(Number(event.target.value));
                      setPage(1);
                    }}
                    className="rounded-lg border border-[#dce5df] bg-white px-3 py-2.5 text-sm text-[#53615a] outline-none focus:border-[#173d35]"
                  >
                    <option value={10}>10 per page</option>
                    <option value={20}>20 per page</option>
                    <option value={50}>50 per page</option>
                  </select>
                </div>

                {(search || stageFilter !== 'ALL') && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#829088]">
                      Active filters:
                    </span>
                    {stageFilter !== 'ALL' && (
                      <span className="rounded-full bg-[#edf3ef] px-3 py-1 text-xs font-medium text-[#456458]">
                        {STATUS_LABELS[stageFilter]}
                      </span>
                    )}
                    {search && (
                      <span className="rounded-full bg-[#edf3ef] px-3 py-1 text-xs font-medium text-[#456458]">
                        Search: {search}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-semibold text-[#a68a58] hover:text-[#173d35]"
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </div>

              {loading ? (
                <div className="flex min-h-64 items-center justify-center">
                  <div className="text-center">
                    <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[#173d35] border-t-transparent" />
                    <p className="text-sm text-[#829088]">
                      Loading shipments...
                    </p>
                  </div>
                </div>
              ) : error && shipments.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="font-semibold text-red-700">
                    Unable to load warehouse shipments
                  </p>
                  <p className="mt-2 text-sm text-[#8b9691]">{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadShipments()}
                    className="mt-4 rounded-lg bg-[#173d35] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Try again
                  </button>
                </div>
              ) : filteredShipments.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#edf3ef] text-xl text-[#173d35]">
                    ⌕
                  </div>
                  <h3 className="mt-4 font-semibold text-[#26332f]">
                    No matching shipments
                  </h3>
                  <p className="mt-2 text-sm text-[#8b9691]">
                    Try changing your search or warehouse stage filter.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 text-sm font-semibold text-[#173d35] hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1050px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#e5e9e6] bg-[#f8faf8]">
                          <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Shipment
                          </th>
                          <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Sender / Receiver
                          </th>
                          <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Destination
                          </th>
                          <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Warehouse Stage
                          </th>
                          <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Public Status
                          </th>
                          <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Updated
                          </th>
                          <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-[#829088]">
                            Action
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-[#edf0ed]">
                        {paginatedShipments.map((shipment) => {
                          const nextStatuses =
                            NEXT_STATUSES[shipment.chinaWarehouseStatus] || [];

                          const expanded = expandedShipment === shipment._id;
                          const canUpdate = canUpdateShipment(shipment);

                          return (
                            <tr key={shipment._id} className="group">
                              <td colSpan={7} className="p-0">
                                <div className="grid grid-cols-[minmax(0,1fr)]">
                                  <div className="flex min-w-[1050px] items-center">
                                    <div className="w-[17%] px-5 py-4">
                                      <p className="text-xs font-bold text-[#173d35]">
                                        {shipment.trackingNumber}
                                      </p>
                                      <p className="mt-1 text-[10px] text-[#9aa49e]">
                                        {shipment.weightKg} kg
                                      </p>
                                    </div>

                                    <div className="w-[18%] px-4 py-4">
                                      <p className="text-xs font-semibold text-[#26332f]">
                                        {shipment.senderName}
                                      </p>
                                      <p className="text-[10px] text-[#8b9691]">
                                        {shipment.senderPhone}
                                      </p>
                                      <div className="my-1 border-t border-dashed border-[#e5e9e6]" />
                                      <p className="text-xs font-semibold text-[#26332f]">
                                        {shipment.receiverName}
                                      </p>
                                      <p className="text-[10px] text-[#8b9691]">
                                        {shipment.receiverPhone}
                                      </p>
                                    </div>

                                    <div className="w-[13%] px-4 py-4">
                                      <p className="text-xs font-medium text-[#53615a]">
                                        {getBranchName(shipment.destinationBranchId)}
                                      </p>
                                    </div>

                                    <div className="w-[15%] px-4 py-4">
                                      <span className={`inline-flex rounded-full px-2.5 py-1.5 text-[10px] font-bold ${STAGE_STYLES[shipment.chinaWarehouseStatus]}`}>
                                        {STATUS_LABELS[shipment.chinaWarehouseStatus]}
                                      </span>
                                    </div>

                                    <div className="w-[13%] px-4 py-4">
                                      <p className="text-xs text-[#53615a]">
                                        {PUBLIC_STATUS_LABELS[shipment.status] || shipment.status}
                                      </p>
                                    </div>

                                    <div className="w-[12%] px-4 py-4">
                                      <p className="text-xs text-[#53615a]">
                                        {formatDate(shipment.updatedAt)}
                                      </p>
                                    </div>

                                    <div className="flex w-[12%] items-center justify-end gap-2 px-5 py-4">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedShipment(expanded ? null : shipment._id)
                                        }
                                        className="rounded-lg border border-[#dce5df] px-3 py-2 text-[10px] font-semibold text-[#53615a] hover:bg-[#f3f7f4]"
                                      >
                                        {expanded ? 'Hide' : 'Details'}
                                      </button>
                                    </div>
                                  </div>

                                  {expanded && (
                                    <div className="border-t border-[#e5e9e6] bg-[#f8faf8] px-5 py-5">
                                      <div className="grid gap-5 lg:grid-cols-3">
                                        <div>
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#a68a58]">
                                            Shipment information
                                          </p>
                                          <div className="mt-3 space-y-2 text-xs">
                                            <p>
                                              <span className="text-[#9aa49e]">Package: </span>
                                              <span className="font-medium text-[#26332f]">
                                                {shipment.packageDescription || '—'}
                                              </span>
                                            </p>
                                            <p>
                                              <span className="text-[#9aa49e]">Weight: </span>
                                              <span className="font-medium text-[#26332f]">
                                                {shipment.weightKg} kg
                                              </span>
                                            </p>
                                            <p>
                                              <span className="text-[#9aa49e]">Created: </span>
                                              <span className="font-medium text-[#26332f]">
                                                {formatDate(shipment.createdAt)}
                                              </span>
                                            </p>
                                            <p>
                                              <span className="text-[#9aa49e]">Destination: </span>
                                              <span className="font-medium text-[#26332f]">
                                                {getBranchName(shipment.destinationBranchId)}
                                              </span>
                                            </p>
                                          </div>
                                        </div>

                                        <div>
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#a68a58]">
                                            Warehouse activity
                                          </p>

                                          <div className="mt-3 space-y-3">
                                            {shipment.chinaWarehouseHistory?.length ? (
                                              [...shipment.chinaWarehouseHistory]
                                                .reverse()
                                                .map((history, index) => (
                                                  <div
                                                    key={`${history.status}-${index}`}
                                                    className="border-l-2 border-[#c6a66b] pl-3"
                                                  >
                                                    <p className="text-xs font-semibold text-[#26332f]">
                                                      {STATUS_LABELS[history.status]}
                                                    </p>
                                                    <p className="mt-0.5 text-[10px] text-[#8b9691]">
                                                      {formatDate(history.changedAt)} · {getUserName(history.updatedBy)}
                                                    </p>
                                                    {history.note && (
                                                      <p className="mt-1 text-xs leading-5 text-[#53615a]">
                                                        {history.note}
                                                      </p>
                                                    )}
                                                  </div>
                                                ))
                                            ) : (
                                              <p className="text-xs text-[#9aa49e]">
                                                No warehouse history available.
                                              </p>
                                            )}
                                          </div>
                                        </div>

                                        <div>
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#a68a58]">
                                            Next operation
                                          </p>

                                          <p className="mt-3 text-xs leading-5 text-[#829088]">
                                            Current stage: {STATUS_LABELS[shipment.chinaWarehouseStatus]}
                                          </p>

                                          {!canUpdate ? (
                                            <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-3 text-xs leading-5 text-blue-700">
                                              View-only access. Only China Warehouse Staff and Admin Owner can update warehouse stages.
                                            </div>
                                          ) : nextStatuses.length > 0 ? (
                                            <div className="mt-3 space-y-2">
                                              {nextStatuses.map((nextStatus) => (
                                                <button
                                                  key={nextStatus}
                                                  type="button"
                                                  onClick={() => openUpdateModal(shipment, nextStatus)}
                                                  className="flex w-full items-center justify-center rounded-lg bg-[#173d35] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#245448]"
                                                >
                                                  {getActionLabel(nextStatus)}
                                                </button>
                                              ))}
                                            </div>
                                          ) : (
                                            <div className="mt-3 rounded-lg bg-violet-50 px-3 py-3 text-xs font-semibold text-violet-700">
                                              ✓ Warehouse dispatch completed
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col justify-between gap-3 border-t border-[#e5e9e6] px-5 py-4 sm:flex-row sm:items-center">
                    <p className="text-xs text-[#829088]">
                      Showing <strong className="text-[#26332f]">{firstItem}–{lastItem}</strong> of{' '}
                      <strong className="text-[#26332f]">{filteredShipments.length}</strong> shipments
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => {
                          setPage((current) => Math.max(1, current - 1));
                          setExpandedShipment(null);
                        }}
                        className="rounded-lg border border-[#dce5df] px-3 py-2 text-xs font-semibold text-[#53615a] hover:bg-[#f3f7f4] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Previous
                      </button>

                      <span className="min-w-20 text-center text-xs font-semibold text-[#53615a]">
                        Page {page} of {totalPages}
                      </span>

                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => {
                          setPage((current) => Math.min(totalPages, current + 1));
                          setExpandedShipment(null);
                        }}
                        className="rounded-lg border border-[#dce5df] px-3 py-2 text-xs font-semibold text-[#53615a] hover:bg-[#f3f7f4] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>

            <section className="rounded-xl border border-[#e5e9e6] bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#a68a58]">
                Warehouse process
              </p>
              <h3 className="mt-1 font-bold text-[#26332f]">
                Five-stage operational workflow
              </h3>
              <p className="mt-1 text-xs text-[#8b9691]">
                Every transition requires an operational note and is recorded in the warehouse activity history.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {STAGES.map((stage, index) => (
                  <div key={stage.status} className="flex items-center gap-2">
                    <span className={`rounded-lg px-3 py-2 text-[10px] font-semibold ${STAGE_STYLES[stage.status]}`}>
                      {stage.title}
                    </span>
                    {index < STAGES.length - 1 && (
                      <span className="text-xs text-[#b4c0b8]">→</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>

        {selectedShipment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#10231d]/60 p-4 backdrop-blur-sm">
            <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="bg-[#173d35] px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d5bd8e]">
                      Warehouse operation
                    </p>
                    <h2 className="mt-2 text-xl font-bold">
                      {getActionLabel(selectedStatus)}
                    </h2>
                    <p className="mt-1 text-xs text-white/65">
                      {selectedShipment.trackingNumber}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeUpdateModal}
                    disabled={updating}
                    className="rounded-lg bg-white/10 px-3 py-1 text-xl text-white hover:bg-white/20 disabled:opacity-50"
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>
              </div>

              <form onSubmit={handleUpdate} className="space-y-5 p-6">
                <div className="rounded-xl border border-[#e5e9e6] bg-[#f7f9f7] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa49e]">
                        Current stage
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#53615a]">
                        {STATUS_LABELS[selectedShipment.chinaWarehouseStatus]}
                      </p>
                    </div>

                    <span className="text-xl text-[#a68a58]">→</span>

                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa49e]">
                        New stage
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#173d35]">
                        {STATUS_LABELS[selectedStatus]}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-[#e9e4d8] bg-[#faf8f2] p-3.5">
                  <p className="text-xs font-semibold text-[#796746]">
                    Operational confirmation
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#8b806d]">
                    {getActionDescription(selectedStatus)}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="warehouse-note"
                    className="mb-2 block text-sm font-semibold text-[#26332f]"
                  >
                    Operational note <span className="text-red-500">*</span>
                  </label>

                  <textarea
                    id="warehouse-note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={4}
                    maxLength={500}
                    required
                    placeholder="Enter package condition, inspection result or dispatch details..."
                    className="w-full resize-none rounded-xl border border-[#dce4df] px-4 py-3 text-sm text-[#26332f] outline-none placeholder:text-[#aab3ad] focus:border-[#173d35] focus:ring-2 focus:ring-[#173d35]/10"
                  />

                  <div className="mt-1 flex items-center justify-between">
                    <p className="text-[10px] text-[#9aa49e]">
                      Saved in warehouse activity history.
                    </p>
                    <p className="text-[10px] text-[#9aa49e]">
                      {note.length}/500
                    </p>
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-[#edf0ed] pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeUpdateModal}
                    disabled={updating}
                    className="rounded-lg border border-[#dce4df] px-5 py-2.5 text-sm font-semibold text-[#53615a] hover:bg-[#f7f8fa] disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={updating || !note.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#173d35] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#245448] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {updating ? 'Saving...' : 'Confirm operation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}

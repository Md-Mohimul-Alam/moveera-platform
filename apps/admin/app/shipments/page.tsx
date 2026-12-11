
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  getAllowedNextStatuses,
  type ShipmentStatus,
  type ApiResponse,
} from '@moveera/shared';

import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';

interface Branch {
  _id: string;
  id?: string;
  name: string;
  code?: string;
  city?: string;
  isActive?: boolean;
}

interface Shipment {
  _id: string;
  trackingNumber: string;
  senderName: string;
  senderPhone: string;
  senderEmail?: string;
  receiverName: string;
  receiverPhone: string;
  receiverEmail?: string;
  originBranchId: Branch | string;
  destinationBranchId: Branch | string;
  packageDescription: string;
  weightKg: number;
  declaredValue?: number;
  status: ShipmentStatus;
  internalNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface ShipmentDetail extends Shipment {
  createdBy?: {
    name: string;
    email?: string;
  } | string;
  assignedTo?: {
    name: string;
    email?: string;
  } | string | null;
  statusHistory?: {
    status: ShipmentStatus;
    note?: string;
    changedAt: string;
    updatedBy?: {
      name: string;
    } | string;
  }[];
}

interface CreateShipmentForm {
  senderName: string;
  senderPhone: string;
  senderEmail: string;
  receiverName: string;
  receiverPhone: string;
  receiverEmail: string;
  originBranchId: string;
  destinationBranchId: string;
  packageDescription: string;
  weightKg: string;
  declaredValue: string;
  internalNotes: string;
}

const INITIAL_FORM: CreateShipmentForm = {
  senderName: '',
  senderPhone: '',
  senderEmail: '',
  receiverName: '',
  receiverPhone: '',
  receiverEmail: '',
  originBranchId: '',
  destinationBranchId: '',
  packageDescription: '',
  weightKg: '',
  declaredValue: '0',
  internalNotes: '',
};

const STATUS_LABELS: Record<ShipmentStatus, string> = {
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

const STATUS_STYLES: Record<ShipmentStatus, string> = {
  QUOTATION_REQUESTED: 'bg-slate-100 text-slate-700',
  QUOTATION_PREPARED: 'bg-blue-100 text-blue-700',
  ORDER_CONFIRMED: 'bg-indigo-100 text-indigo-700',
  RECEIVED_AT_CHINA_WAREHOUSE: 'bg-cyan-100 text-cyan-700',
  PROCESSING: 'bg-amber-100 text-amber-700',
  IN_TRANSIT: 'bg-violet-100 text-violet-700',
  ARRIVED_IN_BANGLADESH: 'bg-sky-100 text-sky-700',
  OUT_FOR_DELIVERY: 'bg-orange-100 text-orange-700',
  DELIVERED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-red-100 text-red-700',
  DELAYED: 'bg-rose-100 text-rose-700',
  RETURNED: 'bg-pink-100 text-pink-700',
  HELD: 'bg-yellow-100 text-yellow-700',
  FAILED_DELIVERY: 'bg-red-100 text-red-700',
};

const getBranchName = (value: Branch | string) =>
  typeof value === 'string'
    ? value
    : value?.name || 'Unknown branch';

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function unwrap<T>(result: T | ApiResponse<T>): T {
  if (
    result &&
    typeof result === 'object' &&
    'data' in result
  ) {
    return (result as ApiResponse<T>).data;
  }

  return result as T;
}

function ShipmentsContent() {
  const { user } = useAuth();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState<CreateShipmentForm>(INITIAL_FORM);

  const [selectedShipment, setSelectedShipment] =
    useState<ShipmentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [statusDraft, setStatusDraft] =
    useState<ShipmentStatus>('QUOTATION_REQUESTED');
  const [statusNote, setStatusNote] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusUpdateError, setStatusUpdateError] = useState('');
  const [statusUpdateSuccess, setStatusUpdateSuccess] = useState('');

  const isStaff = user?.role === 'STAFF';

  const availableStatuses = selectedShipment
    ? getAllowedNextStatuses(
        selectedShipment.status,
        selectedShipment.statusHistory ?? [],
      ).filter((status) => !isStaff || STAFF_STATUSES.includes(status))
    : [];

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const shipmentResult =
        await apiRequest<ApiResponse<Shipment[]>>('/shipments');

      setShipments(unwrap(shipmentResult) || []);

      if (user?.role === 'STAFF') {
        setBranches([]);
      } else {
        const branchResult =
          await apiRequest<ApiResponse<Branch[]>>(
            '/users/available-branches',
          );

        setBranches(unwrap(branchResult) || []);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  const filteredShipments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return shipments.filter((shipment) => {
      const matchesSearch =
        !query ||
        shipment.trackingNumber?.toLowerCase().includes(query) ||
        shipment.senderName?.toLowerCase().includes(query) ||
        shipment.senderPhone?.toLowerCase().includes(query) ||
        shipment.receiverName?.toLowerCase().includes(query) ||
        shipment.receiverPhone?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'ALL' || shipment.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [shipments, search, statusFilter]);

  const stats = useMemo(() => ({
    total: shipments.length,
    inTransit: shipments.filter((item) =>
      ['IN_TRANSIT', 'ARRIVED_IN_BANGLADESH'].includes(item.status),
    ).length,
    processing: shipments.filter((item) =>
      ['PROCESSING', 'RECEIVED_AT_CHINA_WAREHOUSE'].includes(item.status),
    ).length,
    delivered: shipments.filter((item) => item.status === 'DELIVERED').length,
  }), [shipments]);

  function updateField(
    field: keyof CreateShipmentForm,
    value: string,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleViewDetails(shipmentId: string) {
    setSelectedShipment(null);
    setDetailError('');
    setDetailLoading(true);

    setStatusUpdateError('');
    setStatusUpdateSuccess('');
    setStatusNote('');

    try {
      const result = await apiRequest<ApiResponse<ShipmentDetail>>(
        `/shipments/${shipmentId}`,
      );

      const shipment = unwrap(result);

      setSelectedShipment(shipment);
      setStatusDraft(shipment.status);
    } catch (err) {
      setDetailError(getErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleUpdateStatus(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!selectedShipment || statusUpdating) {
      return;
    }

    if (statusDraft === selectedShipment.status) {
      setStatusUpdateError('Please select a different status.');
      return;
    }

    setStatusUpdating(true);
    setStatusUpdateError('');
    setStatusUpdateSuccess('');

    try {
      const result = await apiRequest<ApiResponse<ShipmentDetail>>(
        `/shipments/${selectedShipment._id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: statusDraft,
            ...(statusNote.trim()
              ? { note: statusNote.trim() }
              : {}),
          }),
        },
      );

      const updatedShipment = unwrap(result);

      setSelectedShipment(updatedShipment);
      setStatusDraft(updatedShipment.status);
      setStatusNote('');
      setStatusUpdateSuccess('Shipment status updated successfully.');

      setShipments((previous) =>
        previous.map((shipment) =>
          shipment._id === updatedShipment._id
            ? {
                ...shipment,
                status: updatedShipment.status,
                updatedAt: updatedShipment.updatedAt,
              }
            : shipment,
        ),
      );
    } catch (err) {
      setStatusUpdateError(getErrorMessage(err));
    } finally {
      setStatusUpdating(false);
    }
  }

  async function handleCreateShipment(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (form.originBranchId === form.destinationBranchId) {
      setError('Origin and destination branches must be different.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        senderName: form.senderName.trim(),
        senderPhone: form.senderPhone.trim(),
        ...(form.senderEmail.trim()
          ? { senderEmail: form.senderEmail.trim() }
          : {}),
        receiverName: form.receiverName.trim(),
        receiverPhone: form.receiverPhone.trim(),
        ...(form.receiverEmail.trim()
          ? { receiverEmail: form.receiverEmail.trim() }
          : {}),
        originBranchId: form.originBranchId,
        destinationBranchId: form.destinationBranchId,
        packageDescription: form.packageDescription.trim(),
        weightKg: Number(form.weightKg),
        declaredValue: Number(form.declaredValue || 0),
        ...(form.internalNotes.trim()
          ? { internalNotes: form.internalNotes.trim() }
          : {}),
      };

      await apiRequest('/shipments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setForm(INITIAL_FORM);
      setShowCreateForm(false);
      setSuccess('Shipment created successfully.');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      <AppSidebar
        role={user?.role}
        userName={user?.name}
      />

      <main className="lg:ml-64">
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Operations / Shipments
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Shipments
            </h2>
          </div>

          {!isStaff && (
            <button
              onClick={() => {
                setError('');
                setSuccess('');
                setShowCreateForm(true);
              }}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              + Create Shipment
            </button>
          )}
        </header>

        <div className="space-y-6 p-5 sm:p-8">
          {error && (
            <div className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>
              <button
                onClick={() => setError('')}
                aria-label="Dismiss error"
              >
                ×
              </button>
            </div>
          )}

          {success && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <span>{success}</span>
              <button
                onClick={() => setSuccess('')}
                aria-label="Dismiss success"
              >
                ×
              </button>
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total Shipments', value: stats.total, icon: '📦' },
              { label: 'In Transit', value: stats.inTransit, icon: '🚚' },
              { label: 'Processing', value: stats.processing, icon: '🏭' },
              { label: 'Delivered', value: stats.delivered, icon: '✓' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">{stat.label}</p>
                  <span className="text-xl">{stat.icon}</span>
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {stat.value}
                </p>
              </div>
            ))}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h3 className="font-bold text-slate-900">All Shipments</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Manage and monitor your shipment records.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search tracking, sender, receiver..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-72"
                />

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                >
                  <option value="ALL">All statuses</option>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>

                <button
                  onClick={loadData}
                  disabled={loading}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  ↻ Refresh
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Loading shipments...
              </div>
            ) : filteredShipments.length === 0 ? (
              <div className="p-12 text-center">
                <div className="text-4xl">📦</div>
                <p className="mt-3 font-semibold text-slate-800">
                  No shipments found
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Create a shipment or change your search filters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1150px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Tracking Number</th>
                      <th className="px-5 py-4 font-semibold">Sender</th>
                      <th className="px-5 py-4 font-semibold">Receiver</th>
                      <th className="px-5 py-4 font-semibold">Route</th>
                      <th className="px-5 py-4 font-semibold">Weight</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                      <th className="px-5 py-4 font-semibold">Created</th>
                      <th className="px-5 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredShipments.map((shipment) => (
                      <tr
                        key={shipment._id}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-blue-700">
                          {shipment.trackingNumber}
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {shipment.senderName}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {shipment.senderPhone}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">
                            {shipment.receiverName}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {shipment.receiverPhone}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          <p>{getBranchName(shipment.originBranchId)}</p>
                          <p className="my-1 text-xs text-slate-400">↓</p>
                          <p>{getBranchName(shipment.destinationBranchId)}</p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {shipment.weightKg} kg
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                              STATUS_STYLES[shipment.status] ||
                              'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {STATUS_LABELS[shipment.status] || shipment.status}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                          {shipment.createdAt
                            ? new Date(shipment.createdAt).toLocaleDateString()
                            : '—'}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            onClick={() => handleViewDetails(shipment._id)}
                            className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
              Showing {filteredShipments.length} of {shipments.length} shipments
            </div>
          </section>
        </div>
      </main>

      {(detailLoading || selectedShipment || detailError) && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 sm:p-8">
          <div className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Shipment Details
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Full shipment information and status history
                </p>
              </div>

              <button
                onClick={() => {
                  setSelectedShipment(null);
                  setDetailError('');
                  setStatusUpdateError('');
                  setStatusUpdateSuccess('');
                }}
                className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100"
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            {detailLoading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Loading shipment details...
              </div>
            ) : detailError ? (
              <div className="p-6">
                <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {detailError}
                </p>
              </div>
            ) : selectedShipment ? (
              <div className="max-h-[75vh] space-y-6 overflow-y-auto p-6">
                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Tracking Number
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-xl font-bold text-blue-700">
                      {selectedShipment.trackingNumber}
                    </h4>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        STATUS_STYLES[selectedShipment.status]
                      }`}
                    >
                      {STATUS_LABELS[selectedShipment.status]}
                    </span>
                  </div>
                </div>

                <section>
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    Sender Information
                  </h4>
                  <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                    <DetailField
                      label="Name"
                      value={selectedShipment.senderName}
                    />
                    <DetailField
                      label="Phone"
                      value={selectedShipment.senderPhone}
                    />
                    <DetailField
                      label="Email"
                      value={selectedShipment.senderEmail}
                    />
                  </div>
                </section>

                <section>
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    Receiver Information
                  </h4>
                  <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                    <DetailField
                      label="Name"
                      value={selectedShipment.receiverName}
                    />
                    <DetailField
                      label="Phone"
                      value={selectedShipment.receiverPhone}
                    />
                    <DetailField
                      label="Email"
                      value={selectedShipment.receiverEmail}
                    />
                  </div>
                </section>

                <section>
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    Route & Package
                  </h4>
                  <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                    <DetailField
                      label="Origin"
                      value={getBranchName(selectedShipment.originBranchId)}
                    />
                    <DetailField
                      label="Destination"
                      value={getBranchName(selectedShipment.destinationBranchId)}
                    />
                    <DetailField
                      label="Package Description"
                      value={selectedShipment.packageDescription}
                    />
                    <DetailField
                      label="Weight"
                      value={`${selectedShipment.weightKg} kg`}
                    />
                    <DetailField
                      label="Declared Value"
                      value={String(selectedShipment.declaredValue ?? 0)}
                    />
                  </div>
                </section>

                <section>
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    Assignment & Notes
                  </h4>
                  <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                    <DetailField
                      label="Created By"
                      value={
                        typeof selectedShipment.createdBy === 'object'
                          ? selectedShipment.createdBy?.name
                          : selectedShipment.createdBy
                      }
                    />

                    <DetailField
                      label="Assigned Staff"
                      value={
                        typeof selectedShipment.assignedTo === 'object'
                          ? selectedShipment.assignedTo?.name
                          : selectedShipment.assignedTo || 'Not assigned'
                      }
                    />

                    <div className="sm:col-span-2">
                      <DetailField
                        label="Internal Notes"
                        value={selectedShipment.internalNotes}
                      />
                    </div>
                  </div>
                </section>

                <section>
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    Update Shipment Status
                  </h4>

                  <form
                    onSubmit={handleUpdateStatus}
                    className="space-y-4 rounded-xl border border-slate-200 p-4"
                  >
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-600">
                        New Status
                      </label>

                      <select
                        value={statusDraft}
                        onChange={(event) => {
                          setStatusDraft(event.target.value as ShipmentStatus);
                          setStatusUpdateError('');
                          setStatusUpdateSuccess('');
                        }}
                        disabled={statusUpdating}
                        className="form-input"
                        required
                      >
                        {!availableStatuses.includes(selectedShipment.status) && (
                          <option value={selectedShipment.status} disabled>
                            Current: {STATUS_LABELS[selectedShipment.status]}
                          </option>
                        )}

                        {availableStatuses.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>

                      {isStaff && (
                        <p className="mt-2 text-xs text-slate-500">
                          Staff can update operational shipment statuses only.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-600">
                        Update Note (Optional)
                      </label>

                      <textarea
                        value={statusNote}
                        onChange={(event) => setStatusNote(event.target.value)}
                        maxLength={500}
                        rows={3}
                        disabled={statusUpdating}
                        className="form-input resize-y"
                        placeholder="Add a note about this status update..."
                      />

                      <p className="mt-1 text-right text-xs text-slate-400">
                        {statusNote.length}/500
                      </p>
                    </div>

                    {statusUpdateError && (
                      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                        {statusUpdateError}
                      </p>
                    )}

                    {statusUpdateSuccess && (
                      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
                        {statusUpdateSuccess}
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={
                          statusUpdating ||
                          statusDraft === selectedShipment.status
                        }
                        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {statusUpdating ? 'Updating...' : 'Update Status'}
                      </button>
                    </div>
                  </form>
                </section>

                <section>
                  <h4 className="mb-4 text-sm font-bold text-slate-900">
                    Status History
                  </h4>

                  {!selectedShipment.statusHistory?.length ? (
                    <p className="rounded-xl border border-slate-200 p-5 text-sm text-slate-500">
                      No status history available.
                    </p>
                  ) : (
                    <div className="space-y-0">
                      {selectedShipment.statusHistory.map((entry, index) => {
                        const updatedBy =
                          typeof entry.updatedBy === 'object'
                            ? entry.updatedBy?.name
                            : entry.updatedBy;

                        const historyLength =
                          selectedShipment.statusHistory?.length || 0;

                        return (
                          <div
                            key={`${entry.changedAt}-${index}`}
                            className="relative flex gap-4 pb-6"
                          >
                            <div className="relative flex flex-col items-center">
                              <span className="z-10 mt-1 h-3 w-3 rounded-full border-2 border-blue-600 bg-white" />
                              {index !== historyLength - 1 && (
                                <span className="absolute top-4 h-full w-px bg-slate-200" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 rounded-xl border border-slate-200 p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                    STATUS_STYLES[entry.status]
                                  }`}
                                >
                                  {STATUS_LABELS[entry.status]}
                                </span>

                                <span className="text-xs text-slate-400">
                                  {new Date(entry.changedAt).toLocaleString()}
                                </span>
                              </div>

                              {entry.note && (
                                <p className="mt-3 text-sm text-slate-700">
                                  {entry.note}
                                </p>
                              )}

                              <p className="mt-2 text-xs text-slate-400">
                                Updated by: {updatedBy || 'Unknown'}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <div className="border-t border-slate-100 pt-4 text-xs text-slate-400">
                  Created:{' '}
                  {selectedShipment.createdAt
                    ? new Date(selectedShipment.createdAt).toLocaleString()
                    : '—'}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 sm:p-8">
          <div className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Create Shipment
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Enter sender, receiver, package and route details.
                </p>
              </div>

              <button
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleCreateShipment}
              className="space-y-6 p-6"
            >
              <section>
                <h4 className="mb-4 text-sm font-bold text-slate-800">
                  Sender Information
                </h4>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Sender Name" required>
                    <input
                      required
                      maxLength={100}
                      value={form.senderName}
                      onChange={(e) => updateField('senderName', e.target.value)}
                      className="form-input"
                      placeholder="Full name"
                    />
                  </Field>

                  <Field label="Sender Phone" required>
                    <input
                      required
                      maxLength={30}
                      value={form.senderPhone}
                      onChange={(e) => updateField('senderPhone', e.target.value)}
                      className="form-input"
                      placeholder="+86..."
                    />
                  </Field>

                  <Field label="Sender Email">
                    <input
                      type="email"
                      maxLength={254}
                      value={form.senderEmail}
                      onChange={(e) => updateField('senderEmail', e.target.value)}
                      className="form-input"
                      placeholder="sender@example.com"
                    />
                  </Field>
                </div>
              </section>

              <section className="border-t border-slate-100 pt-5">
                <h4 className="mb-4 text-sm font-bold text-slate-800">
                  Receiver Information
                </h4>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Receiver Name" required>
                    <input
                      required
                      maxLength={100}
                      value={form.receiverName}
                      onChange={(e) => updateField('receiverName', e.target.value)}
                      className="form-input"
                      placeholder="Full name"
                    />
                  </Field>

                  <Field label="Receiver Phone" required>
                    <input
                      required
                      maxLength={30}
                      value={form.receiverPhone}
                      onChange={(e) => updateField('receiverPhone', e.target.value)}
                      className="form-input"
                      placeholder="+880..."
                    />
                  </Field>

                  <Field label="Receiver Email">
                    <input
                      type="email"
                      maxLength={254}
                      value={form.receiverEmail}
                      onChange={(e) => updateField('receiverEmail', e.target.value)}
                      className="form-input"
                      placeholder="receiver@example.com"
                    />
                  </Field>
                </div>
              </section>

              <section className="border-t border-slate-100 pt-5">
                <h4 className="mb-4 text-sm font-bold text-slate-800">
                  Shipment Route
                </h4>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Origin Branch" required>
                    <select
                      required
                      value={form.originBranchId}
                      onChange={(e) => updateField('originBranchId', e.target.value)}
                      className="form-input"
                    >
                      <option value="">Select origin branch</option>
                      {branches.map((branch) => (
                        <option
                          key={branch._id || branch.id}
                          value={branch._id || branch.id}
                        >
                          {branch.name}
                          {branch.city ? ` — ${branch.city}` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Destination Branch" required>
                    <select
                      required
                      value={form.destinationBranchId}
                      onChange={(e) => updateField('destinationBranchId', e.target.value)}
                      className="form-input"
                    >
                      <option value="">Select destination branch</option>
                      {branches.map((branch) => (
                        <option
                          key={branch._id || branch.id}
                          value={branch._id || branch.id}
                        >
                          {branch.name}
                          {branch.city ? ` — ${branch.city}` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                {branches.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    No active branches are available for your account.
                  </p>
                )}
              </section>

              <section className="border-t border-slate-100 pt-5">
                <h4 className="mb-4 text-sm font-bold text-slate-800">
                  Package Information
                </h4>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Package Description" required>
                    <input
                      required
                      maxLength={1000}
                      value={form.packageDescription}
                      onChange={(e) => updateField('packageDescription', e.target.value)}
                      className="form-input"
                      placeholder="Describe the package"
                    />
                  </Field>

                  <Field label="Weight (KG)" required>
                    <input
                      required
                      type="number"
                      min="0.01"
                      max="100000"
                      step="0.01"
                      value={form.weightKg}
                      onChange={(e) => updateField('weightKg', e.target.value)}
                      className="form-input"
                      placeholder="0.00"
                    />
                  </Field>

                  <Field label="Declared Value">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.declaredValue}
                      onChange={(e) => updateField('declaredValue', e.target.value)}
                      className="form-input"
                      placeholder="0.00"
                    />
                  </Field>
                </div>
              </section>

              <section className="border-t border-slate-100 pt-5">
                <Field label="Internal Notes">
                  <textarea
                    maxLength={2000}
                    rows={3}
                    value={form.internalNotes}
                    onChange={(e) => updateField('internalNotes', e.target.value)}
                    className="form-input resize-y"
                    placeholder="Internal notes (not visible to customers)"
                  />
                </Field>
              </section>

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting || branches.length < 2}
                  className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Shipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx global>{`
        .form-input {
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 14px;
          color: #1e293b;
          background: white;
          outline: none;
          transition: border-color 150ms, box-shadow 150ms;
        }
        .form-input:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px #dbeafe;
        }
        .form-input::placeholder {
          color: #94a3b8;
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-slate-600">
        {label}{required ? ' *' : ''}
      </span>
      {children}
    </label>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-800">
        {value || '—'}
      </p>
    </div>
  );
}

export default function ShipmentsPage() {
  return (
    <ProtectedRoute>
      <ShipmentsContent />
    </ProtectedRoute>
  );
}

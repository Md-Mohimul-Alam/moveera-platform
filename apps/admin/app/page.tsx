
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ShipmentStatus, ApiResponse } from '@moveera/shared';

import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';

interface Branch {
  _id?: string;
  name?: string;
  code?: string;
  city?: string;
}

interface Shipment {
  _id: string;
  trackingNumber: string;
  senderName: string;
  receiverName: string;
  originBranchId: Branch | string;
  destinationBranchId: Branch | string;
  status: ShipmentStatus;
  createdAt?: string;
  updatedAt?: string;
  statusHistory?: {
    status: ShipmentStatus;
    note?: string;
    changedAt: string;
  }[];
}

interface Activity {
  id: string;
  trackingNumber: string;
  status: ShipmentStatus;
  changedAt: string;
}

const STATUS_LABELS: Record<ShipmentStatus, string> = {
  QUOTATION_REQUESTED: 'Quotation Requested',
  QUOTATION_PREPARED: 'Quotation Prepared',
  ORDER_CONFIRMED: 'Order Confirmed',
  RECEIVED_AT_CHINA_WAREHOUSE: 'At China Warehouse',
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

function Icon({
  name,
  size = 20,
}: {
  name: string;
  size?: number;
}) {
  const paths: Record<string, React.ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    box: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 8 9 5 9-5" />
        <path d="M3 8v9l9 5 9-5V8" />
        <path d="M12 13v9" />
      </>
    ),
    truck: (
      <>
        <path d="M3 6h12v12H3z" />
        <path d="M15 10h4l3 4v4h-7z" />
        <circle cx="7.5" cy="19" r="1.5" />
        <circle cx="18.5" cy="19" r="1.5" />
      </>
    ),
    warehouse: (
      <>
        <path d="m3 10 9-7 9 7v11H3z" />
        <path d="M9 21v-8h6v8" />
        <path d="M3 10h18" />
      </>
    ),
    check: (
      <>
        <path d="M20 6 9 17l-5-5" />
        <circle cx="12" cy="12" r="9" />
      </>
    ),
    route: (
      <>
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="6" r="3" />
        <path d="M8.5 16.5 15.5 8.5" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
    building: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M9 21V9h6v12M7 7h.01M17 7h.01M7 12h.01M17 12h.01" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.grid}
    </svg>
  );
}

function getBranchName(value: Branch | string) {
  return typeof value === 'string'
    ? value
    : value?.name || 'Unknown branch';
}

function formatDate(value?: string) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function StatusBadge({
  status,
}: {
  status: ShipmentStatus;
}) {
  const styles: Partial<Record<ShipmentStatus, string>> = {
    IN_TRANSIT: 'bg-blue-50 text-blue-700',
    PROCESSING: 'bg-amber-50 text-amber-700',
    ARRIVED_IN_BANGLADESH: 'bg-violet-50 text-violet-700',
    OUT_FOR_DELIVERY: 'bg-orange-50 text-orange-700',
    DELIVERED: 'bg-emerald-50 text-emerald-700',
    RECEIVED_AT_CHINA_WAREHOUSE: 'bg-slate-100 text-slate-700',
    DELAYED: 'bg-rose-50 text-rose-700',
    CANCELLED: 'bg-red-50 text-red-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[status] ?? 'bg-slate-100 text-slate-700'
      }`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {STATUS_LABELS[status] ?? status.replaceAll('_', ' ')}
    </span>
  );
}

function DashboardContent() {
  const { user, logout } = useAuth();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [today, setToday] = useState('');

  const loadShipments = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result =
        await apiRequest<ApiResponse<Shipment[]>>('/shipments');

      setShipments(result.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    );
  }, []);

  useEffect(() => {
    if (user) {
      void loadShipments();
    }
  }, [user, loadShipments]);

  const stats = useMemo(
    () => [
      {
        label: 'Total Shipments',
        value: shipments.length,
        icon: 'box',
        color: 'blue',
        note: 'Accessible shipment records',
      },
      {
        label: 'In Transit',
        value: shipments.filter(
          (item) => item.status === 'IN_TRANSIT',
        ).length,
        icon: 'truck',
        color: 'violet',
        note: 'Currently in transit',
      },
      {
        label: 'At China Warehouse',
        value: shipments.filter(
          (item) =>
            item.status === 'RECEIVED_AT_CHINA_WAREHOUSE',
        ).length,
        icon: 'warehouse',
        color: 'amber',
        note: 'Received at China warehouse',
      },
      {
        label: 'Delivered',
        value: shipments.filter(
          (item) => item.status === 'DELIVERED',
        ).length,
        icon: 'check',
        color: 'green',
        note: 'Successfully delivered',
      },
    ],
    [shipments],
  );

  const weeklyData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();

      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));

      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');

      return {
        key,
        label: date.toLocaleDateString('en-GB', {
          weekday: 'short',
        }),
        created: 0,
        delivered: 0,
      };
    });

    const dayMap = new Map(
      days.map((day) => [day.key, day]),
    );

    shipments.forEach((shipment) => {
      if (shipment.createdAt) {
        const createdDate = new Date(shipment.createdAt);
        const key = [
          createdDate.getFullYear(),
          String(createdDate.getMonth() + 1).padStart(2, '0'),
          String(createdDate.getDate()).padStart(2, '0'),
        ].join('-');

        const day = dayMap.get(key);

        if (day) day.created += 1;
      }

      shipment.statusHistory?.forEach((history) => {
        if (history.status !== 'DELIVERED') return;

        const changedDate = new Date(history.changedAt);
        const key = [
          changedDate.getFullYear(),
          String(changedDate.getMonth() + 1).padStart(2, '0'),
          String(changedDate.getDate()).padStart(2, '0'),
        ].join('-');

        const day = dayMap.get(key);

        if (day) day.delivered += 1;
      });
    });

    return days;
  }, [shipments]);

  const maxWeeklyValue = Math.max(
    1,
    ...weeklyData.map((day) =>
      Math.max(day.created, day.delivered),
    ),
  );

  const statusDistribution = useMemo(() => {
    const total = shipments.length;

    const groups = [
      {
        label: 'In Transit',
        count: shipments.filter(
          (item) => item.status === 'IN_TRANSIT',
        ).length,
        color: 'bg-blue-600',
        hex: '#2563eb',
      },
      {
        label: 'Processing',
        count: shipments.filter(
          (item) => item.status === 'PROCESSING',
        ).length,
        color: 'bg-violet-500',
        hex: '#8b5cf6',
      },
      {
        label: 'Warehouse',
        count: shipments.filter(
          (item) =>
            item.status === 'RECEIVED_AT_CHINA_WAREHOUSE',
        ).length,
        color: 'bg-amber-500',
        hex: '#f59e0b',
      },
      {
        label: 'Delivered',
        count: shipments.filter(
          (item) => item.status === 'DELIVERED',
        ).length,
        color: 'bg-emerald-500',
        hex: '#10b981',
      },
    ];

    const grouped = groups.reduce(
      (sum, item) => sum + item.count,
      0,
    );

    groups.push({
      label: 'Other',
      count: Math.max(0, total - grouped),
      color: 'bg-slate-300',
      hex: '#cbd5e1',
    });

    let current = 0;

    const gradient =
      total === 0
        ? '#e2e8f0 0% 100%'
        : groups
            .map((item) => {
              const start = current;

              current += (item.count / total) * 100;

              return `${item.hex} ${start}% ${current}%`;
            })
            .join(', ');

    return {
      groups,
      gradient,
      total,
    };
  }, [shipments]);

  const recentShipments = useMemo(() => {
    return [...shipments]
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime(),
      )
      .slice(0, 5);
  }, [shipments]);

  const recentActivities = useMemo(() => {
    const activities: Activity[] = [];

    shipments.forEach((shipment) => {
      shipment.statusHistory?.forEach((history, index) => {
        activities.push({
          id: `${shipment._id}-${index}`,
          trackingNumber: shipment.trackingNumber,
          status: history.status,
          changedAt: history.changedAt,
        });
      });
    });

    return activities
      .filter((item) => item.changedAt)
      .sort(
        (a, b) =>
          new Date(b.changedAt).getTime() -
          new Date(a.changedAt).getTime(),
      )
      .slice(0, 5);
  }, [shipments]);

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleLabel =
    user.role === 'ADMIN_OWNER'
      ? 'Admin / Owner'
      : user.role === 'BRANCH_MANAGER'
        ? 'Branch Manager'
        : 'Staff';

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      <AppSidebar
        role={user.role}
        userName={user.name}
      />

      <main className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-xs text-slate-400">
              Workspace / Overview
            </p>

            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400 sm:flex">
              <Icon name="search" size={15} />
              Shipment dashboard
            </div>

            <div className="flex items-center gap-2 border-l border-slate-200 pl-3 sm:pl-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9efff] text-xs font-bold text-blue-700">
                {initials}
              </div>

              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-slate-800">
                  {user.name}
                </p>

                <p className="text-[10px] text-slate-400">
                  {roleLabel}
                </p>
              </div>

              <button
                onClick={() => void logout()}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">
                {today || ' '}
              </p>

              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Welcome back
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Here's what's happening across your logistics operations.
              </p>
            </div>

            <a
              href="/shipments"
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
            >
              + View Shipments
            </a>
          </div>

          {error && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>

              <button
                onClick={() => void loadShipments()}
                className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-red-100"
              >
                Try again
              </button>
            </div>
          )}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">
                    {stat.label}
                  </p>

                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      stat.color === 'blue'
                        ? 'bg-blue-50 text-blue-600'
                        : stat.color === 'violet'
                          ? 'bg-violet-50 text-violet-600'
                          : stat.color === 'amber'
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    <Icon name={stat.icon} size={18} />
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-3xl font-bold tracking-tight text-slate-900">
                    {loading
                      ? '—'
                      : stat.value.toLocaleString()}
                  </p>
                </div>

                <p className="mt-2 text-[11px] text-slate-400">
                  {stat.note}
                </p>
              </div>
            ))}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Shipment Overview
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    Shipments created and delivered over the last 7 days
                  </p>
                </div>

                <span className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-medium text-slate-600">
                  Last 7 days
                </span>
              </div>

              <div className="mt-7 flex h-[190px] items-end justify-between gap-2 border-b border-slate-100 pb-2">
                {weeklyData.map((day) => (
                  <div
                    key={day.key}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div className="flex h-full w-full items-end justify-center gap-1">
                      <div
                        title={`${day.created} created`}
                        style={{
                          height: `${
                            day.created === 0
                              ? 0
                              : Math.max(
                                  4,
                                  (day.created / maxWeeklyValue) * 100,
                                )
                          }%`,
                        }}
                        className="w-3 rounded-t-sm bg-blue-600 sm:w-5"
                      />

                      <div
                        title={`${day.delivered} delivered`}
                        style={{
                          height: `${
                            day.delivered === 0
                              ? 0
                              : Math.max(
                                  4,
                                  (day.delivered / maxWeeklyValue) * 100,
                                )
                          }%`,
                        }}
                        className="hidden w-3 rounded-t-sm bg-blue-200 sm:block"
                      />
                    </div>

                    <span className="text-[10px] text-slate-400">
                      {day.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-5 text-[10px] text-slate-500">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-sm bg-blue-600" />
                  Shipments created
                </span>

                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-sm bg-blue-200" />
                  Shipments delivered
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Shipment Status
                </h3>

                <p className="mt-1 text-xs text-slate-400">
                  Current distribution by status
                </p>
              </div>

              <div className="mt-7 flex items-center gap-6">
                <div
                  className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: `conic-gradient(${statusDistribution.gradient})`,
                  }}
                >
                  <div className="flex h-[94px] w-[94px] flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-2xl font-bold text-slate-900">
                      {loading
                        ? '—'
                        : statusDistribution.total.toLocaleString()}
                    </span>

                    <span className="text-[9px] text-slate-400">
                      Total
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-3">
                  {statusDistribution.groups.map((group) => (
                    <div
                      key={group.label}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="flex items-center gap-2 text-slate-500">
                        <span
                          className={`h-2 w-2 rounded-full ${group.color}`}
                        />
                        {group.label}
                      </span>

                      <span className="font-semibold text-slate-800">
                        {loading
                          ? '—'
                          : group.count.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Recent Shipments
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    Latest shipment records
                  </p>
                </div>

                <a
                  href="/shipments"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  View all shipments →
                </a>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead className="border-y border-slate-100 bg-slate-50/70">
                    <tr className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-3 sm:px-6">
                        Shipment ID
                      </th>
                      <th className="px-4 py-3">Sender</th>
                      <th className="px-4 py-3">Route</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-10 text-center text-xs text-slate-400"
                        >
                          Loading shipments...
                        </td>
                      </tr>
                    ) : recentShipments.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-10 text-center text-xs text-slate-400"
                        >
                          No shipments found.
                        </td>
                      </tr>
                    ) : (
                      recentShipments.map((shipment) => (
                        <tr
                          key={shipment._id}
                          className="text-xs transition hover:bg-slate-50/70"
                        >
                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-blue-700 sm:px-6">
                            {shipment.trackingNumber}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-700">
                            {shipment.senderName || '—'}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-slate-500">
                            {getBranchName(shipment.originBranchId)}
                            {' → '}
                            {getBranchName(shipment.destinationBranchId)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4">
                            <StatusBadge status={shipment.status} />
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-slate-400">
                            {formatDate(shipment.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Recent Activity
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    Latest shipment status updates
                  </p>
                </div>

                <Icon name="clock" size={18} />
              </div>

              <div className="mt-6 space-y-6">
                {loading ? (
                  <p className="text-xs text-slate-400">
                    Loading activity...
                  </p>
                ) : recentActivities.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No shipment activity available yet.
                  </p>
                ) : (
                  recentActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex gap-3"
                    >
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                        <Icon name="clock" size={15} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800">
                          {STATUS_LABELS[activity.status]}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-500">
                          {activity.trackingNumber}
                        </p>

                        <p className="mt-1.5 text-[10px] text-slate-400">
                          {formatDateTime(activity.changedAt)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
            <span>
              © MOVEERA Logistics. All rights reserved.
            </span>

            <span>Admin Portal · Version 1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}


'use client';

import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface Branch {
  name: string;
  code: string;
  city?: string;
}

interface TrackingHistory {
  status: string;
  changedAt: string;
}

interface TrackingResult {
  trackingNumber: string;
  status: string;
  origin: Branch | null;
  destination: Branch | null;
  createdAt: string;
  updatedAt: string;
  statusHistory: TrackingHistory[];
}

interface TrackingResponse {
  success: boolean;
  message?: string;
  data: TrackingResult;
}

const STATUS_LABELS: Record<string, string> = {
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
  HELD: 'On Hold',
  FAILED_DELIVERY: 'Failed Delivery',
};

const navigation = [
  {
    section: 'OVERVIEW',
    items: [
      { label: 'Dashboard', icon: 'grid', href: '/' },
    ],
  },
  {
    section: 'OPERATIONS',
    items: [
      { label: 'Shipments', icon: 'box', href: '/shipments' },
      { label: 'China Warehouse', icon: 'warehouse', href: '#' },
      { label: 'Tracking', icon: 'route', href: '/tracking' },
      { label: 'Customers', icon: 'users', href: '#' },
      { label: 'Quotations & Orders', icon: 'file', href: '#' },
      { label: 'Domestic Delivery', icon: 'truck', href: '#' },
    ],
  },
  {
    section: 'MANAGEMENT',
    items: [
      { label: 'Branches', icon: 'building', href: '/branches' },
      { label: 'Staff Management', icon: 'user', href: '/staff' },
      { label: 'Settings', icon: 'settings', href: '#' },
    ],
  },
];

function Icon({
  name,
  size = 20,
}: {
  name: string;
  size?: number;
}) {
  const paths: Record<string, ReactNode> = {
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

function formatDate(value?: string) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('en-BD', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function TrackingPage() {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipment, setShipment] = useState<TrackingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const number = trackingNumber.trim().toUpperCase();

    if (!number) {
      setError('Please enter your tracking number.');
      return;
    }

    setLoading(true);
    setError('');
    setShipment(null);

    try {
      const response = await fetch(
        `${API_URL}/shipments/track/${encodeURIComponent(number)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
        },
      );

      const result =
        (await response.json()) as TrackingResponse;

      if (!response.ok || !result.success || !result.data) {
        throw new Error(
          result.message ||
            'Shipment not found. Please check your tracking number.',
        );
      }

      setShipment(result.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to track shipment. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  const currentStatusIndex = shipment
    ? shipment.statusHistory.reduce(
        (latestIndex, item, index) =>
          item.status === shipment.status ? index : latestIndex,
        -1,
      )
    : -1;

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[250px] flex-col bg-[#111c35] text-white lg:flex">
        <div className="flex h-[78px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 text-lg font-black">
            M
          </div>
          <div>
            <p className="text-lg font-bold tracking-[0.12em]">MOVEERA</p>
            <p className="text-[10px] tracking-[0.2em] text-slate-400">
              LOGISTICS PLATFORM
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          {navigation.map((group) => (
            <div key={group.section} className="mb-7">
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.16em] text-slate-500">
                {group.section}
              </p>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = item.label === 'Tracking';

                  return (
                    <a
                      key={item.label}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${
                        active
                          ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/20'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon name={item.icon} size={18} />
                      <span className="flex-1">{item.label}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/20 text-sm font-bold text-blue-300">
              <Icon name="route" size={17} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">Public Tracking</p>
              <p className="text-[10px] text-slate-400">
                Shipment lookup
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-h-screen lg:ml-[250px]">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-xs text-slate-400">
              Workspace / Operations
            </p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Shipment Tracking
            </h1>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            <Icon name="route" size={15} />
            Public Tracking
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          <div className="mb-7">
            <p className="text-sm font-medium text-blue-600">
              MOVEERA Logistics
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Track Your Shipment
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Enter your tracking number to see your shipment&apos;s
              latest status and journey.
            </p>
          </div>

          {/* Tracking form */}
          <form
            onSubmit={handleTrack}
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-7"
          >
            <label
              htmlFor="trackingNumber"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Tracking Number
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="trackingNumber"
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                placeholder="e.g. MVR-20261211-55FF1434"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-blue-600 px-7 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Tracking...' : 'Track Shipment'}
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
              >
                {error}
              </p>
            )}
          </form>

          {/* Shipment details */}
          {shipment && (
            <section className="mt-6 space-y-6">
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-7">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Tracking Number
                    </p>
                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {shipment.trackingNumber}
                    </h3>
                  </div>

                  <span className="w-fit rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
                    {STATUS_LABELS[shipment.status] || shipment.status}
                  </span>
                </div>

                <div className="mt-7 grid gap-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Origin
                    </p>
                    <p className="mt-2 font-semibold text-slate-800">
                      {shipment.origin?.name || 'Unavailable'}
                    </p>
                    <p className="text-sm text-slate-500">
                      {shipment.origin?.city || shipment.origin?.code || ''}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Destination
                    </p>
                    <p className="mt-2 font-semibold text-slate-800">
                      {shipment.destination?.name || 'Unavailable'}
                    </p>
                    <p className="text-sm text-slate-500">
                      {shipment.destination?.city || shipment.destination?.code || ''}
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-400">Created</p>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {formatDate(shipment.createdAt)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Last Updated</p>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {formatDate(shipment.updatedAt)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Shipment journey */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-7">
                <h3 className="text-lg font-bold text-slate-900">
                  Shipment Journey
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Track every recorded shipment update.
                </p>

                <div className="mt-7">
                  {!shipment.statusHistory?.length ? (
                    <p className="text-sm text-slate-400">
                      No shipment history is available yet.
                    </p>
                  ) : (
                    shipment.statusHistory.map((item, index) => {
                      const isCurrent = index === currentStatusIndex;

                      return (
                        <div
                          key={`${item.status}-${item.changedAt}-${index}`}
                          className="relative flex gap-4 pb-7 last:pb-0"
                        >
                          {index !== shipment.statusHistory.length - 1 && (
                            <div className="absolute left-[11px] top-7 h-full w-0.5 bg-slate-200" />
                          )}

                          <div
                            className={`relative z-10 mt-1 h-6 w-6 shrink-0 rounded-full border-4 ${
                              isCurrent
                                ? 'border-blue-100 bg-blue-600'
                                : 'border-slate-100 bg-slate-400'
                            }`}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col justify-between gap-1 sm:flex-row">
                              <p
                                className={`text-sm font-semibold ${
                                  isCurrent
                                    ? 'text-blue-700'
                                    : 'text-slate-800'
                                }`}
                              >
                                {STATUS_LABELS[item.status] || item.status}

                                {isCurrent && (
                                  <span className="ml-2 text-xs font-medium text-blue-600">
                                    Current
                                  </span>
                                )}
                              </p>

                              <span className="text-xs text-slate-400">
                                {formatDate(item.changedAt)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          )}

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
            <span>© MOVEERA Logistics. All rights reserved.</span>
            <span>Shipment Tracking</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default TrackingPage;


'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import PageHeader from '@/components/PageHeader';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';
import { apiRequest } from '@/lib/api';

interface Branch {
  _id: string;
  name: string;
  code?: string;
  city?: string;
}

interface Customer {
  name: string;
  email?: string;
  phone: string;
  company?: string;
  address?: string;
}

interface Quotation {
  _id: string;
  quotationNumber: string;
  branchId: Branch | string;
  customer: Customer;
  currency: 'BDT' | 'USD' | 'CNY';
  total: number;
  status: string;
  validUntil?: string;
}

interface ShipmentSummary {
  _id: string;
  trackingNumber: string;
  status: string;
}

interface Order {
  _id: string;
  orderNumber: string;
  quotationId: Quotation | string;
  branchId: Branch | string;
  customer: Customer;
  currency: 'BDT' | 'USD' | 'CNY';
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  status: 'CONFIRMED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
  shipmentId?: string | ShipmentSummary;
  notes?: string;
  createdAt?: string;
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

const money = (value: number, currency: string) =>
  new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const statusStyle: Record<string, string> = {
  CONFIRMED: 'bg-blue-50 text-blue-700',
  PROCESSING: 'bg-amber-50 text-amber-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-red-50 text-red-700',
};

function getError(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong.';
}

function getBranchName(
  branch: Branch | string,
  branches: Branch[],
) {
  if (typeof branch === 'string') {
    return (
      branches.find((item) => item._id === branch)?.name || '—'
    );
  }

  return branch?.name || '—';
}

function getShipment(order: Order): ShipmentSummary | null {
  if (!order.shipmentId) return null;

  if (typeof order.shipmentId === 'string') {
    return null;
  }

  return order.shipmentId;
}

function OrdersContent() {
  const { user, logout } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [destinationBranches, setDestinationBranches] =
    useState<Branch[]>([]);

  const [selectedQuotation, setSelectedQuotation] = useState('');
  const [destinationBranchId, setDestinationBranchId] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [conversionNotes, setConversionNotes] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [conversionOpen, setConversionOpen] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [
        orderResponse,
        quotationResponse,
        branchResponse,
        destinationResponse,
      ] = await Promise.all([
        apiRequest<Envelope<Order[]>>('/orders'),
        apiRequest<Envelope<Quotation[]>>('/quotations'),
        apiRequest<Envelope<Branch[]>>('/branches/accessible'),
        apiRequest<Envelope<Branch[]>>('/branches/destinations'),
      ]);

      setOrders(orderResponse.data || []);
      setQuotations(quotationResponse.data || []);
      setBranches(branchResponse.data || []);
      setDestinationBranches(destinationResponse.data || []);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role !== 'STAFF') {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [user, loadData]);

  const acceptedQuotations = useMemo(() => {
    const convertedQuotationIds = new Set(
      orders.map((order) =>
        typeof order.quotationId === 'string'
          ? order.quotationId
          : order.quotationId?._id,
      ),
    );

    return quotations.filter(
      (quotation) =>
        quotation.status === 'ACCEPTED' &&
        !convertedQuotationIds.has(quotation._id),
    );
  }, [quotations, orders]);

  const selectedQuotationData = useMemo(
    () =>
      acceptedQuotations.find(
        (quotation) => quotation._id === selectedQuotation,
      ),
    [acceptedQuotations, selectedQuotation],
  );

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const shipment = getShipment(order);

      const matchesSearch =
        !term ||
        order.orderNumber?.toLowerCase().includes(term) ||
        order.customer?.name?.toLowerCase().includes(term) ||
        order.customer?.phone?.toLowerCase().includes(term) ||
        order.customer?.company?.toLowerCase().includes(term) ||
        shipment?.trackingNumber?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === 'ALL' || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: orders.length,
      confirmed: orders.filter(
        (order) => order.status === 'CONFIRMED',
      ).length,
      processing: orders.filter(
        (order) => order.status === 'PROCESSING',
      ).length,
      completed: orders.filter(
        (order) => order.status === 'COMPLETED',
      ).length,
    }),
    [orders],
  );

  function resetConversionForm() {
    setSelectedQuotation('');
    setDestinationBranchId('');
    setSenderPhone('');
    setSenderEmail('');
    setWeightKg('');
    setConversionNotes('');
  }

  async function handleConvert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedQuotation) {
      setError('Please select an accepted quotation.');
      return;
    }

    if (!destinationBranchId) {
      setError('Please select a destination branch.');
      return;
    }

    if (!senderPhone.trim()) {
      setError('Please enter the sender phone number.');
      return;
    }

    const parsedWeight = Number(weightKg);

    if (
      !Number.isFinite(parsedWeight) ||
      parsedWeight < 0.01 ||
      parsedWeight > 100000
    ) {
      setError(
        'Package weight must be between 0.01 and 100000 kg.',
      );
      return;
    }

    setConverting(true);

    try {
      const response = await apiRequest<Envelope<Order>>(
        '/orders/convert',
        {
          method: 'POST',
          body: JSON.stringify({
            quotationId: selectedQuotation,
            destinationBranchId,
            senderPhone: senderPhone.trim(),
            senderEmail: senderEmail.trim() || undefined,
            weightKg: parsedWeight,
            notes: conversionNotes.trim() || undefined,
          }),
        },
      );

      const shipment = response.data
        ? getShipment(response.data)
        : null;

      setSuccess(
        shipment?.trackingNumber
          ? `Order created successfully. Shipment tracking number: ${shipment.trackingNumber}`
          : 'Order and shipment created successfully.',
      );

      resetConversionForm();
      setConversionOpen(false);
      await loadData();
    } catch (err) {
      setError(getError(err));
    } finally {
      setConverting(false);
    }
  }

  if (!user) return null;

  if (user.role === 'STAFF') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f8fa] p-6">
        <div className="max-w-md rounded-2xl border border-[#e5e9e6] bg-white p-8 text-center shadow-sm">
          <div className="mb-4 text-4xl">🔒</div>
          <h1 className="text-xl font-bold text-[#26332f]">
            Access restricted
          </h1>
          <p className="mt-2 text-sm text-[#8b9691]">
            Order management is available to Admin/Owner and Branch
            Manager accounts.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-[#173d35] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#245448]"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#26332f]">
      <AppSidebar role={user.role} userName={user.name} />

      <main className="min-h-screen lg:ml-64">
        <PageHeader title="Orders" section="Workspace / Operations" />

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-[#8b9691]">
                Workspace / Operations / Orders
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#26332f]">
                Order Management
              </h2>
              <p className="mt-1 text-sm text-[#8b9691]">
                Manage customer orders and their linked shipments.
              </p>
            </div>

            <button
              onClick={() => {
                setConversionOpen((current) => !current);
                setError('');
                setSuccess('');
              }}
              className="rounded-lg bg-[#173d35] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#245448]"
            >
              + Convert Quotation
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            >
              {success}
            </div>
          )}

          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Total Orders',
                value: counts.total,
                color: 'text-[#26332f]',
              },
              {
                label: 'Confirmed',
                value: counts.confirmed,
                color: 'text-[#173d35]',
              },
              {
                label: 'Processing',
                value: counts.processing,
                color: 'text-[#a68a58]',
              },
              {
                label: 'Completed',
                value: counts.completed,
                color: 'text-[#245448]',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[#e5e9e6] bg-white p-5 shadow-sm"
              >
                <p className="text-xs font-medium text-[#8b9691]">
                  {item.label}
                </p>
                <p
                  className={`mt-3 text-3xl font-bold tracking-tight ${item.color}`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </section>

          {conversionOpen && (
            <section className="mb-6 overflow-hidden rounded-xl border border-[#e5e9e6] bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-[#e5e9e6] px-5 py-5 sm:px-6">
                <div>
                  <h3 className="text-sm font-bold text-[#26332f]">
                    Convert Accepted Quotation
                  </h3>
                  <p className="mt-1 text-xs text-[#8b9691]">
                    This will create an order and automatically generate
                    its shipment.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setConversionOpen(false)}
                  className="text-xs font-semibold text-[#8b9691] hover:text-[#26332f]"
                >
                  Close ✕
                </button>
              </div>

              <form
                onSubmit={handleConvert}
                className="space-y-5 p-5 sm:p-6"
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#26332f] md:col-span-2">
                    Accepted quotation *
                    <select
                      required
                      value={selectedQuotation}
                      onChange={(event) =>
                        setSelectedQuotation(event.target.value)
                      }
                      className="mt-2 w-full rounded-lg border border-[#e5e9e6] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-[#173d35]"
                    >
                      <option value="">
                        Select an accepted quotation
                      </option>
                      {acceptedQuotations.map((quotation) => (
                        <option
                          key={quotation._id}
                          value={quotation._id}
                        >
                          {quotation.quotationNumber} —{' '}
                          {quotation.customer?.name} —{' '}
                          {money(quotation.total, quotation.currency)}
                        </option>
                      ))}
                    </select>

                    {acceptedQuotations.length === 0 && (
                      <span className="mt-2 block text-[11px] text-amber-700">
                        No unconverted accepted quotations are currently
                        available.
                      </span>
                    )}
                  </label>

                  {selectedQuotationData && (
                    <>
                      <div className="rounded-lg bg-[#edf3ef] p-4">
                        <p className="text-[10px] text-[#8b9691]">
                          Customer
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#26332f]">
                          {selectedQuotationData.customer.name}
                        </p>
                        <p className="mt-1 text-[11px] text-[#8b9691]">
                          {selectedQuotationData.customer.phone}
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#edf3ef] p-4">
                        <p className="text-[10px] text-[#8b9691]">
                          Origin branch
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#26332f]">
                          {getBranchName(
                            selectedQuotationData.branchId,
                            branches,
                          )}
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#edf3ef] p-4 md:col-span-2">
                        <p className="text-[10px] text-[#8b9691]">
                          Quotation total / Shipment declared value
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#173d35]">
                          {money(
                            selectedQuotationData.total,
                            selectedQuotationData.currency,
                          )}
                        </p>
                      </div>
                    </>
                  )}

                  <label className="block text-xs font-semibold text-[#26332f] md:col-span-2">
                    Destination branch *
                    <select
                      required
                      value={destinationBranchId}
                      onChange={(event) =>
                        setDestinationBranchId(event.target.value)
                      }
                      className="mt-2 w-full rounded-lg border border-[#e5e9e6] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-[#173d35]"
                    >
                      <option value="">
                        Select destination branch
                      </option>
                      {destinationBranches.map((branch) => (
                        <option
                          key={branch._id}
                          value={branch._id}
                          disabled={
                            !!selectedQuotationData &&
                            (typeof selectedQuotationData.branchId ===
                            'string'
                              ? selectedQuotationData.branchId
                              : selectedQuotationData.branchId._id) ===
                              branch._id
                          }
                        >
                          {branch.name}
                          {branch.code ? ` (${branch.code})` : ''}
                          {branch.city ? ` — ${branch.city}` : ''}
                        </option>
                      ))}
                    </select>

                    {destinationBranches.length === 0 && (
                      <span className="mt-2 block text-[11px] text-amber-700">
                        No active destination branches were returned.
                        Check your branch configuration.
                      </span>
                    )}
                  </label>

                  <div className="md:col-span-2">
                    <p className="mb-3 text-xs font-bold text-[#173d35]">
                      Shipment details
                    </p>
                    <p className="text-[11px] text-[#8b9691]">
                      Sender name will be set automatically to MOVEERA
                      Limited. Receiver information will come from the
                      quotation customer.
                    </p>
                  </div>

                  <label className="block text-xs font-semibold text-[#26332f]">
                    Sender phone *
                    <input
                      required
                      type="tel"
                      maxLength={30}
                      value={senderPhone}
                      onChange={(event) =>
                        setSenderPhone(event.target.value)
                      }
                      placeholder="Enter sender phone number"
                      className="mt-2 w-full rounded-lg border border-[#e5e9e6] px-3 py-3 text-sm font-normal outline-none focus:border-[#173d35]"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-[#26332f]">
                    Sender email
                    <input
                      type="email"
                      maxLength={254}
                      value={senderEmail}
                      onChange={(event) =>
                        setSenderEmail(event.target.value)
                      }
                      placeholder="Optional sender email"
                      className="mt-2 w-full rounded-lg border border-[#e5e9e6] px-3 py-3 text-sm font-normal outline-none focus:border-[#173d35]"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-[#26332f] md:col-span-2">
                    Package weight (kg) *
                    <input
                      required
                      type="number"
                      min="0.01"
                      max="100000"
                      step="0.01"
                      value={weightKg}
                      onChange={(event) =>
                        setWeightKg(event.target.value)
                      }
                      placeholder="e.g. 12.5"
                      className="mt-2 w-full rounded-lg border border-[#e5e9e6] px-3 py-3 text-sm font-normal outline-none focus:border-[#173d35]"
                    />
                    <span className="mt-1 block text-[10px] font-normal text-[#8b9691]">
                      Enter the actual package weight. Allowed range:
                      0.01–100000 kg.
                    </span>
                  </label>
                </div>

                <label className="block text-xs font-semibold text-[#26332f]">
                  Order notes
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={conversionNotes}
                    onChange={(event) =>
                      setConversionNotes(event.target.value)
                    }
                    placeholder="Optional notes for this order and shipment..."
                    className="mt-2 w-full rounded-lg border border-[#e5e9e6] px-3 py-3 text-sm font-normal outline-none focus:border-[#173d35]"
                  />
                </label>

                <div className="rounded-lg border border-[#e5e9e6] bg-[#f7f8fa] p-4">
                  <p className="text-xs font-semibold text-[#26332f]">
                    After conversion
                  </p>
                  <ul className="mt-2 space-y-1 text-[11px] text-[#8b9691]">
                    <li>• An order will be created with status CONFIRMED.</li>
                    <li>• A shipment will be created with status ORDER_CONFIRMED.</li>
                    <li>• A unique MVR tracking number will be generated.</li>
                    <li>• The shipment will be linked to the order.</li>
                  </ul>
                </div>

                <div className="flex justify-end gap-3 border-t border-[#e5e9e6] pt-5">
                  <button
                    type="button"
                    onClick={() => {
                      setConversionOpen(false);
                      setError('');
                    }}
                    className="rounded-lg border border-[#e5e9e6] px-4 py-2.5 text-xs font-semibold text-[#26332f] hover:bg-[#f7f8fa]"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      converting ||
                      acceptedQuotations.length === 0 ||
                      destinationBranches.length === 0
                    }
                    className="rounded-lg bg-[#173d35] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#245448] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {converting
                      ? 'Creating order and shipment...'
                      : 'Create Order & Shipment'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="overflow-hidden rounded-xl border border-[#e5e9e6] bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e9e6] px-5 py-5 sm:px-6">
              <div>
                <h3 className="text-sm font-bold text-[#26332f]">
                  All Orders
                </h3>
                <p className="mt-1 text-xs text-[#8b9691]">
                  View orders and their linked shipments.
                </p>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search order, customer or tracking..."
                  className="rounded-lg border border-[#e5e9e6] bg-[#f7f8fa] px-3 py-2.5 text-xs outline-none focus:border-[#173d35] sm:w-72"
                />

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  className="rounded-lg border border-[#e5e9e6] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#173d35]"
                >
                  <option value="ALL">All statuses</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-[#8b9691]">
                Loading orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-[#26332f]">
                  No orders found
                </p>
                <p className="mt-1 text-xs text-[#8b9691]">
                  Convert an accepted quotation to create your first
                  order and shipment.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] text-left">
                  <thead className="bg-[#f7f8fa]">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-[#8b9691]">
                      <th className="px-5 py-4">Order</th>
                      <th className="px-5 py-4">Customer</th>
                      <th className="px-5 py-4">Quotation</th>
                      <th className="px-5 py-4">Branch</th>
                      <th className="px-5 py-4">Shipment / Tracking</th>
                      <th className="px-5 py-4">Date</th>
                      <th className="px-5 py-4">Total</th>
                      <th className="px-5 py-4">Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#e5e9e6]">
                    {filteredOrders.map((order) => {
                      const quotationNumber =
                        typeof order.quotationId === 'string'
                          ? quotations.find(
                              (quotation) =>
                                quotation._id === order.quotationId,
                            )?.quotationNumber || '—'
                          : order.quotationId?.quotationNumber || '—';

                      const shipment = getShipment(order);

                      return (
                        <tr
                          key={order._id}
                          className="transition hover:bg-[#f7f8fa]"
                        >
                          <td className="px-5 py-4">
                            <p className="text-xs font-bold text-[#26332f]">
                              {order.orderNumber}
                            </p>
                            <p className="mt-1 text-[10px] text-[#8b9691]">
                              {order.shipmentId
                                ? 'Shipment linked'
                                : 'No shipment linked'}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-xs font-semibold text-[#26332f]">
                              {order.customer?.name}
                            </p>
                            <p className="mt-1 text-[10px] text-[#8b9691]">
                              {order.customer?.phone}
                            </p>
                          </td>

                          <td className="px-5 py-4 text-xs text-[#8b9691]">
                            {quotationNumber}
                          </td>

                          <td className="px-5 py-4 text-xs text-[#8b9691]">
                            {getBranchName(order.branchId, branches)}
                          </td>

                          <td className="px-5 py-4">
                            {shipment ? (
                              <div>
                                <Link
                                  href="/shipments"
                                  className="text-xs font-semibold text-[#173d35] hover:text-[#245448] hover:underline"
                                >
                                  {shipment.trackingNumber}
                                </Link>
                                <p className="mt-1 text-[10px] text-[#8b9691]">
                                  {shipment.status}
                                </p>
                              </div>
                            ) : order.shipmentId ? (
                              <span className="text-xs text-[#8b9691]">
                                Shipment linked
                              </span>
                            ) : (
                              <span className="text-xs text-amber-700">
                                Not linked
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-xs text-[#8b9691]">
                            {order.createdAt
                              ? new Date(
                                  order.createdAt,
                                ).toLocaleDateString()
                              : '—'}
                          </td>

                          <td className="px-5 py-4 text-xs font-bold text-[#26332f]">
                            {money(order.total, order.currency)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                                statusStyle[order.status] ||
                                'bg-[#f7f8fa] text-[#8b9691]'
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-[#e5e9e6] px-6 py-3">
              <p className="text-[10px] text-[#8b9691]">
                Showing {filteredOrders.length} of {orders.length} orders
              </p>
            </div>
          </section>

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-[#e5e9e6] pt-5 text-[10px] text-[#8b9691]">
            <span>© MOVEERA Logistics. All rights reserved.</span>
            <span>Admin Portal · Version 1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <ProtectedRoute>
      <OrdersContent />
    </ProtectedRoute>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';
import { apiRequest } from '@/lib/api';

interface Branch {
  _id: string;
  name: string;
  code?: string;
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
  shipmentId?: string;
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
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function getBranchName(
  branch: Branch | string,
  branches: Branch[],
) {
  if (typeof branch === 'string') {
    return branches.find((item) => item._id === branch)?.name || '—';
  }

  return branch?.name || '—';
}

function OrdersContent() {
  const { user, logout } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  const [selectedQuotation, setSelectedQuotation] = useState('');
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
      const [orderResponse, quotationResponse, branchResponse] =
        await Promise.all([
          apiRequest<Envelope<Order[]>>('/orders'),
          apiRequest<Envelope<Quotation[]>>('/quotations'),
          apiRequest<Envelope<Branch[]>>('/branches/accessible'),
        ]);

      setOrders(orderResponse.data || []);
      setQuotations(quotationResponse.data || []);
      setBranches(branchResponse.data || []);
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

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.orderNumber?.toLowerCase().includes(term) ||
        order.customer?.name?.toLowerCase().includes(term) ||
        order.customer?.phone?.toLowerCase().includes(term) ||
        order.customer?.company?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === 'ALL' || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: orders.length,
      confirmed: orders.filter((order) => order.status === 'CONFIRMED').length,
      processing: orders.filter((order) => order.status === 'PROCESSING').length,
      completed: orders.filter((order) => order.status === 'COMPLETED').length,
    }),
    [orders],
  );

  async function handleConvert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedQuotation) {
      setError('Please select an accepted quotation.');
      return;
    }

    setConverting(true);

    try {
      await apiRequest<Envelope<Order>>('/orders/convert', {
        method: 'POST',
        body: JSON.stringify({
          quotationId: selectedQuotation,
          notes: conversionNotes.trim() || undefined,
        }),
      });

      setSuccess('Quotation successfully converted into an order.');
      setSelectedQuotation('');
      setConversionNotes('');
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
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8fc] p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mb-4 text-4xl">🔒</div>
          <h1 className="text-xl font-bold text-slate-900">Access restricted</h1>
          <p className="mt-2 text-sm text-slate-500">
            Order management is available to Admin/Owner and Branch Manager accounts.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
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
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      <AppSidebar role={user.role} userName={user.name} />

      <main className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-xs text-slate-400">Workspace / Operations</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Orders
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3 sm:pl-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9efff] text-xs font-bold text-blue-700">
                {initials}
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-slate-800">{user.name}</p>
                <p className="text-[10px] text-slate-400">
                  {user.role === 'ADMIN_OWNER' ? 'Admin / Owner' : 'Branch Manager'}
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
                Workspace / Operations / Orders
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Order Management
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Track confirmed customer orders converted from accepted quotations.
              </p>
            </div>

            <button
              onClick={() => {
                setConversionOpen((current) => !current);
                setError('');
                setSuccess('');
              }}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700"
            >
              + Convert Quotation
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {success}
            </div>
          )}

          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total Orders', value: counts.total, color: 'text-slate-900' },
              { label: 'Confirmed', value: counts.confirmed, color: 'text-blue-600' },
              { label: 'Processing', value: counts.processing, color: 'text-amber-600' },
              { label: 'Completed', value: counts.completed, color: 'text-emerald-600' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <p className={`mt-3 text-3xl font-bold tracking-tight ${item.color}`}>
                  {item.value}
                </p>
              </div>
            ))}
          </section>

          {conversionOpen && (
            <section className="mb-6 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Convert Accepted Quotation
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Create an order from a customer-approved quotation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConversionOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Close ✕
                </button>
              </div>

              <form onSubmit={handleConvert} className="space-y-4 p-5 sm:p-6">
                <label className="block text-xs font-semibold text-slate-700">
                  Accepted quotation *
                  <select
                    required
                    value={selectedQuotation}
                    onChange={(event) => setSelectedQuotation(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-blue-500"
                  >
                    <option value="">Select an accepted quotation</option>
                    {acceptedQuotations.map((quotation) => (
                      <option key={quotation._id} value={quotation._id}>
                        {quotation.quotationNumber} — {quotation.customer?.name} — {money(quotation.total, quotation.currency)}
                      </option>
                    ))}
                  </select>
                  {acceptedQuotations.length === 0 && (
                    <span className="mt-2 block text-[11px] text-amber-600">
                      No unconverted accepted quotations are currently available.
                    </span>
                  )}
                </label>

                {selectedQuotation && (() => {
                  const quotation = acceptedQuotations.find(
                    (item) => item._id === selectedQuotation,
                  );

                  if (!quotation) return null;

                  return (
                    <div className="grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-[10px] text-slate-400">Customer</p>
                        <p className="mt-1 text-xs font-semibold text-slate-800">{quotation.customer.name}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">Branch</p>
                        <p className="mt-1 text-xs font-semibold text-slate-800">
                          {getBranchName(quotation.branchId, branches)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">Quotation total</p>
                        <p className="mt-1 text-xs font-bold text-slate-900">
                          {money(quotation.total, quotation.currency)}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                <label className="block text-xs font-semibold text-slate-700">
                  Order notes
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={conversionNotes}
                    onChange={(event) => setConversionNotes(event.target.value)}
                    placeholder="Optional notes for this order..."
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500"
                  />
                </label>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={() => setConversionOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={converting || acceptedQuotations.length === 0}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {converting ? 'Converting...' : 'Create Order'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">All Orders</h3>
                <p className="mt-1 text-xs text-slate-400">
                  View orders within your permitted branches.
                </p>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search order or customer..."
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-blue-500 sm:w-64"
                />
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-blue-500"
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
              <div className="p-12 text-center text-sm text-slate-400">
                Loading orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-slate-700">No orders found</p>
                <p className="mt-1 text-xs text-slate-400">
                  Convert an accepted quotation to create your first order.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-4">Order</th>
                      <th className="px-5 py-4">Customer</th>
                      <th className="px-5 py-4">Quotation</th>
                      <th className="px-5 py-4">Branch</th>
                      <th className="px-5 py-4">Date</th>
                      <th className="px-5 py-4">Total</th>
                      <th className="px-5 py-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((order) => {
                      const quotationNumber =
                        typeof order.quotationId === 'string'
                          ? quotations.find((quotation) => quotation._id === order.quotationId)?.quotationNumber || '—'
                          : order.quotationId?.quotationNumber || '—';

                      return (
                        <tr key={order._id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="text-xs font-bold text-slate-800">{order.orderNumber}</p>
                            <p className="mt-1 text-[10px] text-slate-400">{order.shipmentId ? 'Shipment linked' : 'No shipment linked'}</p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-xs font-semibold text-slate-800">{order.customer?.name}</p>
                            <p className="mt-1 text-[10px] text-slate-400">{order.customer?.phone}</p>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">{quotationNumber}</td>
                          <td className="px-5 py-4 text-xs text-slate-500">{getBranchName(order.branchId, branches)}</td>
                          <td className="px-5 py-4 text-xs text-slate-500">
                            {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—'}
                          </td>
                          <td className="px-5 py-4 text-xs font-bold text-slate-800">
                            {money(order.total, order.currency)}
                          </td>
                          <td className="px-5 py-4">
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyle[order.status] || 'bg-slate-100 text-slate-600'}`}>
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

            <div className="border-t border-slate-100 px-6 py-3">
              <p className="text-[10px] text-slate-400">
                Showing {filteredOrders.length} of {orders.length} orders
              </p>
            </div>
          </section>

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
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


'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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

type InquiryStatus =
  | 'NEW'
  | 'REVIEWING'
  | 'CONTACTED'
  | 'CONVERTED'
  | 'CLOSED';

interface QuoteInquiry {
  _id: string;
  inquiryNumber: string;
  name: string;
  email: string;
  phone: string;
  origin: string;
  destination: string;
  shippingMethod: string;
  productDescription: string;
  weight?: string | number;
  additionalInfo?: string;
  status: InquiryStatus;
  assignedBranchId?: Branch | string | null;
  quotationId?: {
    quotationNumber: string;
    status: string;
  } | string | null;
  createdAt: string;
  updatedAt?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

const STATUS_OPTIONS: InquiryStatus[] = [
  'NEW',
  'REVIEWING',
  'CONTACTED',
  'CONVERTED',
  'CLOSED',
];

const STATUS_STYLES: Record<InquiryStatus, string> = {
  NEW: 'bg-blue-50 text-blue-700',
  REVIEWING: 'bg-amber-50 text-amber-700',
  CONTACTED: 'bg-violet-50 text-violet-700',
  CONVERTED: 'bg-emerald-50 text-emerald-700',
  CLOSED: 'bg-slate-100 text-slate-600',
};

function getError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function formatDate(date?: string): string {
  if (!date) return '—';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '—';

  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getBranchName(
  assignedBranchId?: Branch | string | null,
): string {
  if (!assignedBranchId) return 'Not assigned';

  if (typeof assignedBranchId === 'string') {
    return 'Assigned';
  }

  return assignedBranchId.name || 'Assigned';
}

function QuoteInquiriesContent() {
  const { user } = useAuth();

  const [inquiries, setInquiries] = useState<QuoteInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await apiRequest<
        ApiEnvelope<QuoteInquiry[]>
      >('/quote-inquiries');

      setInquiries(
        Array.isArray(response.data) ? response.data : [],
      );
    } catch (err) {
      setError(getError(err));
      setInquiries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    if (user.role === 'STAFF') {
      setLoading(false);
      return;
    }

    void loadInquiries();
  }, [user, loadInquiries]);

  const filteredInquiries = useMemo(() => {
    const term = search.trim().toLowerCase();

    return inquiries.filter((inquiry) => {
      const matchesSearch =
        !term ||
        inquiry.inquiryNumber?.toLowerCase().includes(term) ||
        inquiry.name?.toLowerCase().includes(term) ||
        inquiry.email?.toLowerCase().includes(term) ||
        inquiry.phone?.toLowerCase().includes(term) ||
        inquiry.origin?.toLowerCase().includes(term) ||
        inquiry.destination?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === 'ALL' ||
        inquiry.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [inquiries, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: inquiries.length,
      new: inquiries.filter((item) => item.status === 'NEW').length,
      reviewing: inquiries.filter(
        (item) => item.status === 'REVIEWING',
      ).length,
      contacted: inquiries.filter(
        (item) => item.status === 'CONTACTED',
      ).length,
      converted: inquiries.filter(
        (item) => item.status === 'CONVERTED',
      ).length,
    }),
    [inquiries],
  );

  if (!user) return null;

  if (user.role === 'STAFF') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f8fa] p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mb-4 text-4xl">🔒</div>

          <h1 className="text-xl font-bold text-slate-900">
            Access restricted
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Quote inquiry management is available to Admin/Owner
            and Branch Manager accounts.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-[#173d35] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-800">
      <AppSidebar
        role={user.role}
        userName={user.name}
      />

      <main className="min-h-screen lg:ml-64">
        <PageHeader
          title="Quote Inquiries"
          section="Workspace / Commercial"
        />

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">

          {/* Page heading */}
          <div className="mb-7">
            <p className="text-sm text-slate-500">
              Workspace / Commercial / Quote Inquiries
            </p>

            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Customer Inquiry Management
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Review customer transportation requests and monitor
              their quotation progress.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <span>{error}</span>

              <button
                type="button"
                onClick={() => void loadInquiries()}
                className="font-semibold underline"
              >
                Try again
              </button>
            </div>
          )}

          {/* Statistics */}
          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[
              {
                label: 'Total Inquiries',
                value: counts.total,
              },
              {
                label: 'New Inquiries',
                value: counts.new,
              },
              {
                label: 'Under Review',
                value: counts.reviewing,
              },
              {
                label: 'Contacted',
                value: counts.contacted,
              },
              {
                label: 'Converted',
                value: counts.converted,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <p className="text-xs font-medium text-slate-500">
                  {item.label}
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-[#173d35]">
                  {item.value}
                </p>
              </div>
            ))}
          </section>

          {/* Inquiry table */}
          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">

            {/* Table heading */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  All Customer Inquiries
                </h3>

                <p className="mt-1 text-xs text-slate-400">
                  Review and track incoming quote requests.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadInquiries()}
                disabled={loading}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {loading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {/* Filters */}
            <div className="grid gap-3 border-b border-slate-100 p-5 sm:grid-cols-[1fr_200px]">
              <input
                type="search"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search inquiry number, customer, phone or route..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs outline-none transition focus:border-[#173d35] focus:bg-white"
              />

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-xs outline-none focus:border-[#173d35]"
              >
                <option value="ALL">All statuses</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {/* Loading */}
            {loading ? (
              <div className="p-12 text-center">
                <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-[#173d35]" />

                <p className="text-sm text-slate-400">
                  Loading quote inquiries...
                </p>
              </div>
            ) : filteredInquiries.length === 0 ? (
              /* Empty state */
              <div className="p-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#edf3ef] text-xl">
                  📋
                </div>

                <p className="text-sm font-semibold text-slate-700">
                  {search || statusFilter !== 'ALL'
                    ? 'No matching inquiries found'
                    : 'No quote inquiries yet'}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {search || statusFilter !== 'ALL'
                    ? 'Try changing your search or status filter.'
                    : 'Customer quote requests will appear here.'}
                </p>
              </div>
            ) : (
              /* Inquiry records */
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-6 py-4">
                        Inquiry
                      </th>

                      <th className="px-6 py-4">
                        Customer
                      </th>

                      <th className="px-6 py-4">
                        Shipment Route
                      </th>

                      <th className="px-6 py-4">
                        Method
                      </th>

                      <th className="px-6 py-4">
                        Assigned Branch
                      </th>

                      <th className="px-6 py-4">
                        Status
                      </th>

                      <th className="px-6 py-4">
                        Received
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredInquiries.map((inquiry) => (
                      <tr
                        key={inquiry._id}
                        className="group cursor-pointer transition hover:bg-[#f3f7f5]"
                      >
                        <td className="px-6 py-4">
                          <Link
                            href={`/quote-inquiries/${encodeURIComponent(inquiry._id)}`}
                            aria-label={`View inquiry ${inquiry.inquiryNumber}`}
                            className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#173d35]"
                          >
                            <p className="text-xs font-bold text-[#173d35] group-hover:underline">
                              {inquiry.inquiryNumber}
                            </p>

                            <p className="mt-1 text-[10px] text-slate-400">
                              {inquiry._id.slice(-8).toUpperCase()}
                            </p>
                          </Link>
                        </td>

                        <td className="px-6 py-4">
                          <Link
                            href={`/quote-inquiries/${encodeURIComponent(inquiry._id)}`}
                            className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#173d35]"
                          >
                            <p className="text-xs font-semibold text-slate-800">
                              {inquiry.name}
                            </p>

                            <p className="mt-1 text-[10px] text-slate-400">
                              {inquiry.phone}
                            </p>

                            <p className="mt-1 text-[10px] text-slate-400">
                              {inquiry.email}
                            </p>
                          </Link>
                        </td>

                        <td className="px-6 py-4">
                          <Link
                            href={`/quote-inquiries/${encodeURIComponent(inquiry._id)}`}
                            className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#173d35]"
                          >
                            <p className="text-xs font-medium text-slate-700">
                              {inquiry.origin}
                            </p>

                            <p className="my-1 text-[10px] text-slate-400">
                              ↓
                            </p>

                            <p className="text-xs font-medium text-slate-700">
                              {inquiry.destination}
                            </p>
                          </Link>
                        </td>

                        <td className="px-6 py-4 text-xs text-slate-600">
                          {inquiry.shippingMethod}
                        </td>

                        <td className="px-6 py-4 text-xs text-slate-600">
                          {getBranchName(inquiry.assignedBranchId)}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1.5 text-[10px] font-bold ${
                              STATUS_STYLES[inquiry.status] ||
                              'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {inquiry.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-xs text-slate-500">
                          {formatDate(inquiry.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer */}
            <div className="border-t border-slate-100 px-6 py-3">
              <p className="text-[10px] text-slate-400">
                Showing {filteredInquiries.length} of{' '}
                {inquiries.length} inquiries
              </p>
            </div>
          </section>

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
            <span>
              © MOVEERA Logistics. All rights reserved.
            </span>

            <span>
              Admin Portal · Quote Inquiry Management
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function QuoteInquiriesPage() {
  return (
    <ProtectedRoute>
      <QuoteInquiriesContent />
    </ProtectedRoute>
  );
}

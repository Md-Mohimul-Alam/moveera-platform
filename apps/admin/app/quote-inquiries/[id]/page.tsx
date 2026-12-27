
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';
import PageHeader from '@/components/PageHeader';

type InquiryStatus =
  | 'NEW'
  | 'REVIEWING'
  | 'CONTACTED'
  | 'CONVERTED'
  | 'CLOSED';

interface Branch {
  _id: string;
  name: string;
  code: string;
  city?: string;
  isActive?: boolean;
}

interface AssignedBy {
  name?: string;
  email?: string;
}

interface Quotation {
  quotationNumber?: string;
  status?: string;
  total?: number;
  currency?: string;
}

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
  weight?: number;
  additionalInfo?: string;
  status: InquiryStatus;
  assignedBranchId?: Branch | string | null;
  assignedBy?: AssignedBy | string | null;
  quotationId?: Quotation | string | null;
  internalNote?: string;
  createdAt: string;
  updatedAt?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

const STATUS_OPTIONS: { value: InquiryStatus; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'REVIEWING', label: 'Reviewing' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'CLOSED', label: 'Closed' },
];

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function getBranchId(
  assignedBranch: QuoteInquiry['assignedBranchId'],
): string {
  if (!assignedBranch) return '';
  return typeof assignedBranch === 'string'
    ? assignedBranch
    : assignedBranch._id;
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

function DetailItem({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-medium text-slate-800">
        {value === undefined || value === null || value === ''
          ? '—'
          : value}
      </p>
    </div>
  );
}

function QuoteInquiryDetailContent() {
  const params = useParams<{ id: string }>();
  const inquiryId = params.id;

  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_OWNER';
  const isManager = user?.role === 'BRANCH_MANAGER';
  const canAccess = isAdmin || isManager;

  const [inquiry, setInquiry] = useState<QuoteInquiry | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [status, setStatus] = useState<InquiryStatus>('NEW');
  const [internalNote, setInternalNote] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');

  const [loading, setLoading] = useState(true);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [branchError, setBranchError] = useState('');
  const [success, setSuccess] = useState('');

  const loadInquiry = useCallback(async () => {
    if (!inquiryId) return;

    setLoading(true);
    setError('');

    try {
      const response = await apiRequest<ApiEnvelope<QuoteInquiry>>(
        `/quote-inquiries/${encodeURIComponent(inquiryId)}`,
      );

      const item = response.data;

      setInquiry(item);
      setStatus(item.status);
      setInternalNote(item.internalNote ?? '');
      setSelectedBranchId(getBranchId(item.assignedBranchId));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [inquiryId]);

  const loadBranches = useCallback(async () => {
    if (!isAdmin) return;

    setBranchesLoading(true);
    setBranchError('');

    try {
      const response = await apiRequest<ApiEnvelope<Branch[]>>(
        '/branches/destinations',
      );

      setBranches(response.data ?? []);
    } catch (err) {
      setBranchError(getErrorMessage(err));
    } finally {
      setBranchesLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!canAccess) {
      setLoading(false);
      return;
    }

    void loadInquiry();
    void loadBranches();
  }, [canAccess, loadInquiry, loadBranches]);

  const originalBranchId = useMemo(
    () => getBranchId(inquiry?.assignedBranchId),
    [inquiry],
  );

  const assignedBranchName = useMemo(() => {
    const assigned = inquiry?.assignedBranchId;

    if (!assigned) return 'Not assigned';

    if (typeof assigned === 'string') {
      const match = branches.find((branch) => branch._id === assigned);
      return match
        ? `${match.name} (${match.code})`
        : 'Assigned branch';
    }

    return `${assigned.name} (${assigned.code})`;
  }, [inquiry, branches]);

  const assignedByLabel = useMemo(() => {
    const assignedBy = inquiry?.assignedBy;

    if (!assignedBy) return '—';
    if (typeof assignedBy === 'string') return assignedBy;

    return assignedBy.name
      ? `${assignedBy.name}${assignedBy.email ? ` · ${assignedBy.email}` : ''}`
      : assignedBy.email ?? '—';
  }, [inquiry]);

  const quotation = inquiry?.quotationId;
  const quotationDetails =
    quotation && typeof quotation !== 'string' ? quotation : null;

  async function handleSave() {
    if (!inquiry) return;

    const payload: {
      status?: InquiryStatus;
      internalNote?: string;
      assignedBranchId?: string;
    } = {};

    if (status !== inquiry.status) {
      payload.status = status;
    }

    if (internalNote !== (inquiry.internalNote ?? '')) {
      payload.internalNote = internalNote;
    }

    if (
      isAdmin &&
      selectedBranchId &&
      selectedBranchId !== originalBranchId
    ) {
      payload.assignedBranchId = selectedBranchId;
    }

    if (Object.keys(payload).length === 0) {
      setSuccess('There are no changes to save.');
      setError('');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await apiRequest<ApiEnvelope<QuoteInquiry>>(
        `/quote-inquiries/${encodeURIComponent(inquiry._id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
        },
      );

      const updated = response.data;

      setInquiry(updated);
      setStatus(updated.status);
      setInternalNote(updated.internalNote ?? '');
      setSelectedBranchId(getBranchId(updated.assignedBranchId));
      setSuccess(response.message || 'Inquiry updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!canAccess) {
    return (
      <div className="flex min-h-screen bg-[#f7f8fa]">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <PageHeader
            title="Quote Inquiry"
            section="Commercial / Quote Inquiries"
          />
          <div className="p-6">
            <div className="rounded-xl border border-red-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-slate-900">
                Access denied
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                You do not have permission to view quote inquiries.
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex text-sm font-semibold text-[#173d35] hover:underline"
              >
                Return to dashboard
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f7f8fa]">
      <AppSidebar />

      <main className="min-w-0 flex-1">
        <PageHeader
          title="Quote Inquiry Details"
          section="Commercial / Quote Inquiries"
        />

        <div className="space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link
                href="/quote-inquiries"
                className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#173d35]"
              >
                <span aria-hidden="true">←</span>
                Back to Quote Inquiries
              </Link>

              <h1 className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">
                {inquiry?.inquiryNumber ?? 'Quote Inquiry'}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Review customer requirements and manage this inquiry.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadInquiry()}
              disabled={loading || saving}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            >
              {success}
            </div>
          )}

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading inquiry details...
            </div>
          ) : !inquiry ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8">
              <h2 className="font-semibold text-slate-900">
                Inquiry could not be loaded
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Check the inquiry ID or refresh the page.
              </p>
              <button
                type="button"
                onClick={() => void loadInquiry()}
                className="mt-4 rounded-lg bg-[#173d35] px-4 py-2 text-sm font-semibold text-white hover:bg-[#245448]"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Customer Information
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Contact details provided with this request.
                    </p>
                  </div>

                  <span className="rounded-full bg-[#f1f5f3] px-3 py-1 text-xs font-semibold text-[#173d35]">
                    {inquiry.status.replaceAll('_', ' ')}
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <DetailItem label="Customer name" value={inquiry.name} />
                  <DetailItem label="Email" value={inquiry.email} />
                  <DetailItem label="Phone" value={inquiry.phone} />
                  <DetailItem
                    label="Inquiry number"
                    value={inquiry.inquiryNumber}
                  />
                  <DetailItem
                    label="Submitted"
                    value={formatDate(inquiry.createdAt)}
                  />
                  <DetailItem
                    label="Last updated"
                    value={formatDate(inquiry.updatedAt)}
                  />
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Shipping Requirements
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Route and shipment information from the customer.
                </p>

                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <DetailItem label="Origin" value={inquiry.origin} />
                  <DetailItem
                    label="Destination"
                    value={inquiry.destination}
                  />
                  <DetailItem
                    label="Shipping method"
                    value={inquiry.shippingMethod}
                  />
                  <DetailItem
                    label="Estimated weight"
                    value={
                      inquiry.weight !== undefined
                        ? `${inquiry.weight} kg`
                        : 'Not provided'
                    }
                  />
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <DetailItem
                    label="Product description"
                    value={inquiry.productDescription}
                  />
                </div>

                <div className="mt-5">
                  <DetailItem
                    label="Additional information"
                    value={inquiry.additionalInfo || 'No additional information'}
                  />
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Assignment Information
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Branch responsible for handling this inquiry.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <DetailItem
                    label="Assigned branch"
                    value={assignedBranchName}
                  />
                  <DetailItem
                    label="Assigned by"
                    value={assignedByLabel}
                  />
                </div>

                {isAdmin && (
                  <div className="mt-6 max-w-xl">
                    <label
                      htmlFor="assignedBranch"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      Assign to branch
                    </label>

                    <select
                      id="assignedBranch"
                      value={selectedBranchId}
                      onChange={(event) =>
                        setSelectedBranchId(event.target.value)
                      }
                      disabled={branchesLoading || saving}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#173d35] focus:ring-2 focus:ring-[#173d35]/10 disabled:bg-slate-100"
                    >
                      {!originalBranchId && (
                        <option value="">Select a branch</option>
                      )}

                      {branches.map((branch) => (
                        <option key={branch._id} value={branch._id}>
                          {branch.name} ({branch.code})
                          {branch.city ? ` — ${branch.city}` : ''}
                        </option>
                      ))}
                    </select>

                    {branchesLoading && (
                      <p className="mt-2 text-xs text-slate-500">
                        Loading active branches...
                      </p>
                    )}

                    {branchError && (
                      <p className="mt-2 text-xs text-red-600">
                        Could not load branches: {branchError}
                      </p>
                    )}

                    <p className="mt-2 text-xs text-slate-500">
                      Only active destination branches are available for assignment.
                    </p>
                  </div>
                )}

                {!isAdmin && (
                  <p className="mt-5 text-xs text-slate-500">
                    Branch assignment can only be changed by an administrator.
                  </p>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Manage Inquiry
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update the inquiry status and add internal staff notes.
                </p>

                <div className="mt-6 max-w-xl">
                  <label
                    htmlFor="inquiryStatus"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Inquiry status
                  </label>

                  <select
                    id="inquiryStatus"
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as InquiryStatus)
                    }
                    disabled={saving}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#173d35] focus:ring-2 focus:ring-[#173d35]/10 disabled:bg-slate-100"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="internalNote"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Internal note
                  </label>

                  <textarea
                    id="internalNote"
                    rows={5}
                    maxLength={1000}
                    value={internalNote}
                    onChange={(event) => setInternalNote(event.target.value)}
                    disabled={saving}
                    placeholder="Add an internal note for your team. This is not shown to the customer."
                    className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#173d35] focus:ring-2 focus:ring-[#173d35]/10 disabled:bg-slate-100"
                  />

                  <p className="mt-1 text-right text-xs text-slate-400">
                    {internalNote.length}/1000 characters
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving || branchesLoading}
                    className="rounded-lg bg-[#173d35] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#245448] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? 'Saving changes...' : 'Save Changes'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatus(inquiry.status);
                      setInternalNote(inquiry.internalNote ?? '');
                      setSelectedBranchId(originalBranchId);
                      setError('');
                      setSuccess('');
                    }}
                    disabled={saving}
                    className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reset Changes
                  </button>
                </div>
              </section>

              {quotationDetails && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-base font-semibold text-slate-900">
                    Related Quotation
                  </h2>

                  <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
                    <DetailItem
                      label="Quotation number"
                      value={quotationDetails.quotationNumber}
                    />
                    <DetailItem
                      label="Quotation status"
                      value={quotationDetails.status}
                    />
                    <DetailItem
                      label="Total"
                      value={
                        quotationDetails.total !== undefined
                          ? `${quotationDetails.currency ?? ''} ${quotationDetails.total}`.trim()
                          : '—'
                      }
                    />
                  </div>
                </section>
              )}

              <p className="text-xs text-slate-400">
                Internal notes are for staff use only. Customers cannot see these notes.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function QuoteInquiryDetailPage() {
  return (
    <ProtectedRoute>
      <QuoteInquiryDetailContent />
    </ProtectedRoute>
  );
}

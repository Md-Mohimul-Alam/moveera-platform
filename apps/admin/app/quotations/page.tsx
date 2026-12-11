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
  city?: string;
}

interface QuotationItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount?: number;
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
  items: QuotationItem[];
  currency: 'BDT' | 'USD' | 'CNY';
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  taxPercentage?: number;
  validityDays: number;
  validUntil: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED';
  notes?: string;
  terms?: string;
  createdAt?: string;
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface QuotationForm {
  branchId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  company: string;
  address: string;
  currency: 'BDT' | 'USD' | 'CNY';
  discount: string;
  taxPercentage: string;
  shipping: string;
  validityDays: string;
  notes: string;
  terms: string;
  items: QuotationItem[];
}

const emptyForm: QuotationForm = {
  branchId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  company: '',
  address: '',
  currency: 'BDT',
  discount: '0',
  taxPercentage: '0',
  shipping: '0',
  validityDays: '30',
  notes: '',
  terms: '',
  items: [{ description: '', quantity: 1, unitPrice: 0 }],
};

const money = (value: number, currency: string) =>
  new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const statusStyle: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-600',
  SENT: 'bg-blue-50 text-blue-700',
  ACCEPTED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-red-50 text-red-700',
  EXPIRED: 'bg-amber-50 text-amber-700',
  CONVERTED: 'bg-violet-50 text-violet-700',
};

function getError(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function QuotationContent() {
  const { user, logout } = useAuth();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [form, setForm] = useState<QuotationForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [branchResponse, quotationResponse] = await Promise.all([
        apiRequest<Envelope<Branch[]>>('/branches/accessible'),
        apiRequest<Envelope<Quotation[]>>('/quotations'),
      ]);

      setBranches(branchResponse.data || []);
      setQuotations(quotationResponse.data || []);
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

  const subtotal = useMemo(
    () =>
      form.items.reduce(
        (sum, item) =>
          sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
        0,
      ),
    [form.items],
  );

  const discount = Math.max(0, Number(form.discount || 0));
  const taxPercentage = Math.max(0, Number(form.taxPercentage || 0));
  const shipping = Math.max(0, Number(form.shipping || 0));
  const tax = Math.max(0, (subtotal - discount) * taxPercentage / 100);
  const total = Math.max(0, subtotal - discount + tax + shipping);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return quotations.filter((quotation) => {
      const matchesSearch =
        !term ||
        quotation.quotationNumber?.toLowerCase().includes(term) ||
        quotation.customer?.name?.toLowerCase().includes(term) ||
        quotation.customer?.phone?.toLowerCase().includes(term) ||
        quotation.customer?.company?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === 'ALL' || quotation.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [quotations, search, statusFilter]);

  const counts = useMemo(() => ({
    total: quotations.length,
    draft: quotations.filter((q) => q.status === 'DRAFT').length,
    sent: quotations.filter((q) => q.status === 'SENT').length,
    accepted: quotations.filter((q) => ['ACCEPTED', 'CONVERTED'].includes(q.status)).length,
  }), [quotations]);

  function updateField<K extends keyof QuotationForm>(
    field: K,
    value: QuotationForm[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateItem(index: number, field: keyof QuotationItem, value: string) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === 'description' ? value : Number(value),
            }
          : item,
      ),
    }));
  }

  function resetForm() {
    setForm({
      ...emptyForm,
      branchId: branches[0]?._id || '',
    });
    setEditingId(null);
    setFormOpen(false);
  }

  function startCreate() {
    setError('');
    setSuccess('');
    setEditingId(null);
    setForm({
      ...emptyForm,
      branchId: branches[0]?._id || '',
    });
    setFormOpen(true);
  }

  function startEdit(quotation: Quotation) {
    const branchId =
      typeof quotation.branchId === 'string'
        ? quotation.branchId
        : quotation.branchId?._id || '';

    setForm({
      branchId,
      customerName: quotation.customer?.name || '',
      customerEmail: quotation.customer?.email || '',
      customerPhone: quotation.customer?.phone || '',
      company: quotation.customer?.company || '',
      address: quotation.customer?.address || '',
      currency: quotation.currency || 'BDT',
      discount: String(quotation.discount || 0),
      taxPercentage: String(
        quotation.subtotal > quotation.discount
          ? (quotation.tax / (quotation.subtotal - quotation.discount)) * 100
          : 0,
      ),
      shipping: String(quotation.shipping || 0),
      validityDays: String(quotation.validityDays || 30),
      notes: quotation.notes || '',
      terms: quotation.terms || '',
      items: quotation.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    });

    setEditingId(quotation._id);
    setFormOpen(true);
    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.branchId) {
      setError('Please select an operating branch.');
      return;
    }

    if (!form.items.length || form.items.some(
      (item) => !item.description.trim() || item.quantity <= 0 || item.unitPrice < 0,
    )) {
      setError('Add valid quotation items with a description, quantity and price.');
      return;
    }

    if (discount > subtotal) {
      setError('Discount cannot exceed the subtotal.');
      return;
    }

    setSaving(true);

    const payload = {
      branchId: form.branchId,
      customer: {
        name: form.customerName.trim(),
        email: form.customerEmail.trim() || undefined,
        phone: form.customerPhone.trim(),
        company: form.company.trim() || undefined,
        address: form.address.trim() || undefined,
      },
      items: form.items.map(({ description, quantity, unitPrice }) => ({
        description: description.trim(),
        quantity: Number(quantity),
        unitPrice: Number(unitPrice),
      })),
      currency: form.currency,
      discount,
      taxPercentage,
      shipping,
      validityDays: Number(form.validityDays),
      notes: form.notes,
      terms: form.terms,
    };

    try {
      if (editingId) {
        await apiRequest<Envelope<Quotation>>(`/quotations/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setSuccess('Quotation updated successfully.');
      } else {
        await apiRequest<Envelope<Quotation>>('/quotations', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccess('Quotation created successfully.');
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(quotation: Quotation, status: string) {
    const actionText = status === 'SENT'
      ? 'send'
      : status === 'ACCEPTED'
        ? 'accept'
        : 'reject';

    if (!window.confirm(`Are you sure you want to ${actionText} ${quotation.quotationNumber}?`)) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      await apiRequest<Envelope<Quotation>>(`/quotations/${quotation._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      setSuccess(`Quotation ${quotation.quotationNumber} updated.`);
      await loadData();
    } catch (err) {
      setError(getError(err));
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
            Quotation management is available to Admin/Owner and Branch Manager accounts.
          </p>
          <Link href="/" className="mt-6 inline-flex rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const initials = user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      <AppSidebar role={user.role} userName={user.name} />

      <main className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-xs text-slate-400">Workspace / Operations</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">Quotations</h1>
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
              <button onClick={() => void logout()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                Logout
              </button>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">Workspace / Operations / Quotations</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Quotation Management</h2>
              <p className="mt-1 text-sm text-slate-500">Prepare, send and manage customer quotations.</p>
            </div>
            <button onClick={startCreate} className="rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700">
              + Create Quotation
            </button>
          </div>

          {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          {success && <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>}

          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total Quotations', value: counts.total, color: 'text-slate-900' },
              { label: 'Draft', value: counts.draft, color: 'text-slate-600' },
              { label: 'Sent', value: counts.sent, color: 'text-blue-600' },
              { label: 'Accepted / Converted', value: counts.accepted, color: 'text-emerald-600' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <p className={`mt-3 text-3xl font-bold tracking-tight ${item.color}`}>{item.value}</p>
              </div>
            ))}
          </section>

          {formOpen && (
            <section className="mb-6 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{editingId ? 'Edit Draft Quotation' : 'Create Quotation'}</h3>
                  <p className="mt-1 text-xs text-slate-400">Enter customer details, shipment pricing and quotation items.</p>
                </div>
                <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 hover:text-slate-900">Close ✕</button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-7 p-5 sm:p-6">
                <div>
                  <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">Quotation details</h4>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <label className="text-xs font-semibold text-slate-700">
                      Operating branch *
                      <select required value={form.branchId} onChange={(e) => updateField('branchId', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-blue-500">
                        <option value="">Select branch</option>
                        {branches.map((branch) => <option key={branch._id} value={branch._id}>{branch.name}{branch.code ? ` (${branch.code})` : ''}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Currency
                      <select value={form.currency} onChange={(e) => updateField('currency', e.target.value as QuotationForm['currency'])} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-blue-500">
                        <option value="BDT">BDT — Bangladeshi Taka</option>
                        <option value="USD">USD — US Dollar</option>
                        <option value="CNY">CNY — Chinese Yuan</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Validity (days)
                      <input type="number" min="1" max="365" required value={form.validityDays} onChange={(e) => updateField('validityDays', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                    </label>
                  </div>
                </div>

                <div>
                  <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">Customer information</h4>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {([
                      ['customerName', 'Customer name *', true],
                      ['customerPhone', 'Phone number *', true],
                      ['customerEmail', 'Email address', false],
                      ['company', 'Company', false],
                      ['address', 'Address', false],
                    ] as const).map(([field, label, required]) => (
                      <label key={field} className="text-xs font-semibold text-slate-700">
                        {label}
                        <input required={required} value={form[field]} onChange={(e) => updateField(field, e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Quotation items</h4>
                      <p className="mt-1 text-[11px] text-slate-400">Add each service or shipment charge as a separate line.</p>
                    </div>
                    <button type="button" onClick={() => updateField('items', [...form.items, { description: '', quantity: 1, unitPrice: 0 }])} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                      + Add item
                    </button>
                  </div>

                  <div className="space-y-3">
                    {form.items.map((item, index) => (
                      <div key={index} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-[minmax(0,1fr)_100px_140px_40px]">
                        <label className="text-[11px] font-semibold text-slate-500">
                          Description *
                          <input required value={item.description} onChange={(e) => updateItem(index, 'description', e.target.value)} placeholder="e.g. International shipping service" className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-blue-500" />
                        </label>
                        <label className="text-[11px] font-semibold text-slate-500">
                          Quantity *
                          <input required type="number" min="0.001" step="0.001" value={item.quantity} onChange={(e) => updateItem(index, 'quantity', e.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-blue-500" />
                        </label>
                        <label className="text-[11px] font-semibold text-slate-500">
                          Unit price *
                          <input required type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(index, 'unitPrice', e.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-blue-500" />
                        </label>
                        <button type="button" disabled={form.items.length === 1} onClick={() => updateField('items', form.items.filter((_, itemIndex) => itemIndex !== index))} className="mt-5 h-9 rounded-md text-lg text-red-500 hover:bg-red-50 disabled:opacity-30" aria-label="Remove item">×</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">Pricing adjustments</h4>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="text-xs font-semibold text-slate-700">Discount ({form.currency})
                      <input type="number" min="0" step="0.01" value={form.discount} onChange={(e) => updateField('discount', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">Tax percentage (%)
                      <input type="number" min="0" max="100" step="0.01" value={form.taxPercentage} onChange={(e) => updateField('taxPercentage', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">Shipping ({form.currency})
                      <input type="number" min="0" step="0.01" value={form.shipping} onChange={(e) => updateField('shipping', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                    </label>
                  </div>

                  <div className="mt-5 ml-auto max-w-sm space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
                    <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(subtotal, form.currency)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Discount</span><span>− {money(discount, form.currency)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Tax</span><span>{money(tax, form.currency)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Shipping</span><span>{money(shipping, form.currency)}</span></div>
                    <div className="flex justify-between border-t border-slate-200 pt-3 font-bold text-slate-900"><span>Total</span><span>{money(total, form.currency)}</span></div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">Internal notes
                    <textarea rows={3} value={form.notes} onChange={(e) => updateField('notes', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">Terms and conditions
                    <textarea rows={3} value={form.terms} onChange={(e) => updateField('terms', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500" />
                  </label>
                </div>

                <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                  <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                  <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                    {saving ? 'Saving...' : editingId ? 'Save Draft Changes' : 'Create Draft Quotation'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">All Quotations</h3>
                <p className="mt-1 text-xs text-slate-400">Search and manage quotations within your permitted branches.</p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number, customer..." className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-blue-500 sm:w-64" />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-blue-500">
                  <option value="ALL">All statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="SENT">Sent</option>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="CONVERTED">Converted</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-slate-400">Loading quotations...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-slate-700">No quotations found</p>
                <p className="mt-1 text-xs text-slate-400">Create a quotation or change your search filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-4">Quotation</th>
                      <th className="px-5 py-4">Customer</th>
                      <th className="px-5 py-4">Branch</th>
                      <th className="px-5 py-4">Valid until</th>
                      <th className="px-5 py-4">Total</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((quotation) => {
                      const branchName = typeof quotation.branchId === 'string'
                        ? branches.find((branch) => branch._id === quotation.branchId)?.name || '—'
                        : quotation.branchId?.name || '—';

                      return (
                        <tr key={quotation._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="text-xs font-bold text-slate-800">{quotation.quotationNumber}</p>
                            <p className="mt-1 text-[10px] text-slate-400">{quotation.createdAt ? new Date(quotation.createdAt).toLocaleDateString() : '—'}</p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-xs font-semibold text-slate-800">{quotation.customer?.name}</p>
                            <p className="mt-1 text-[10px] text-slate-400">{quotation.customer?.phone}</p>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">{branchName}</td>
                          <td className="px-5 py-4 text-xs text-slate-500">{quotation.validUntil ? new Date(quotation.validUntil).toLocaleDateString() : '—'}</td>
                          <td className="px-5 py-4 text-xs font-bold text-slate-800">{money(quotation.total, quotation.currency)}</td>
                          <td className="px-5 py-4">
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyle[quotation.status] || 'bg-slate-100 text-slate-600'}`}>{quotation.status}</span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              {quotation.status === 'DRAFT' && (
                                <>
                                  <button onClick={() => startEdit(quotation)} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">Edit</button>
                                  <button onClick={() => void changeStatus(quotation, 'SENT')} className="rounded-md bg-blue-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-blue-700">Send</button>
                                </>
                              )}
                              {quotation.status === 'SENT' && (
                                <>
                                  <button onClick={() => void changeStatus(quotation, 'ACCEPTED')} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-emerald-700">Accept</button>
                                  <button onClick={() => void changeStatus(quotation, 'REJECTED')} className="rounded-md border border-red-200 px-2.5 py-1.5 text-[10px] font-semibold text-red-600 hover:bg-red-50">Reject</button>
                                </>
                              )}
                              {quotation.status !== 'DRAFT' && quotation.status !== 'SENT' && (
                                <span className="text-[10px] text-slate-400">No actions</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-100 px-6 py-3">
              <p className="text-[10px] text-slate-400">Showing {filtered.length} of {quotations.length} quotations</p>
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

export default function QuotationsPage() {
  return (
    <ProtectedRoute>
      <QuotationContent />
    </ProtectedRoute>
  );
}

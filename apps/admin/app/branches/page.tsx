
'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { apiRequest } from '@/lib/api';

interface Branch {
  _id: string;
  name: string;
  code: string;
  city?: string;
  address?: string;
  isActive: boolean;
  createdAt?: string;
}

interface BranchForm {
  name: string;
  code: string;
  city: string;
  address: string;
}

const emptyForm: BranchForm = {
  name: '',
  code: '',
  city: '',
  address: '',
};

const navigation = [
  {
    section: 'OVERVIEW',
    items: [{ label: 'Dashboard', icon: 'grid', href: '/' }],
  },
  {
    section: 'OPERATIONS',
    items: [
      { label: 'Shipments', icon: 'box', href: '#' },
      { label: 'China Warehouse', icon: 'warehouse', href: '#' },
      { label: 'Tracking', icon: 'route', href: '#' },
      { label: 'Customers', icon: 'users', href: '#' },
      { label: 'Quotations & Orders', icon: 'file', href: '#' },
      { label: 'Domestic Delivery', icon: 'truck', href: '#' },
    ],
  },
  {
    section: 'MANAGEMENT',
    items: [
      { label: 'Branches', icon: 'building', href: '/branches' },
      { label: 'Staff Management', icon: 'user', href: '#' },
      { label: 'Settings', icon: 'settings', href: '#' },
    ],
  },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'grid':
      return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></svg>;
    case 'box':
      return <svg {...common}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></svg>;
    case 'truck':
      return <svg {...common}><path d="M3 6h12v12H3zM15 10h4l3 4v4h-7" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="18.5" cy="19" r="1.5" /></svg>;
    case 'warehouse':
      return <svg {...common}><path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8M3 10h18" /></svg>;
    case 'route':
      return <svg {...common}><circle cx="6" cy="18" r="3" /><circle cx="18" cy="6" r="3" /><path d="M8.5 16.5 15.5 8.5" /></svg>;
    case 'users':
      return <svg {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'file':
      return <svg {...common}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8" /></svg>;
    case 'building':
      return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 21V9h6v12M7 7h.01M17 7h.01M7 12h.01M17 12h.01" /></svg>;
    case 'user':
      return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" /></svg>;
    case 'settings':
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" /></svg>;
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>;
    case 'plus':
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
    case 'edit':
      return <svg {...common}><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></svg>;
    case 'ban':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></svg>;
    case 'check-circle':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="9" /></svg>;
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function BranchManagementContent() {
  const { user, logout } = useAuth();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [form, setForm] = useState<BranchForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await apiRequest<Branch[]>('/branches');
      setBranches(result);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'ADMIN_OWNER') {
      void loadBranches();
    } else {
      setLoading(false);
    }
  }, [user, loadBranches]);

  const filteredBranches = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return branches;

    return branches.filter((branch) =>
      [branch.name, branch.code, branch.city, branch.address]
        .some((value) => value?.toLowerCase().includes(term)),
    );
  }, [branches, search]);

  const activeCount = branches.filter((branch) => branch.isActive).length;
  const inactiveCount = branches.length - activeCount;

  function updateField(field: keyof BranchForm, value: string) {
    setForm((current) => ({
      ...current,
      [field]: field === 'code' ? value.toUpperCase() : value,
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError('');
  }

  function startEditing(branch: Branch) {
    setEditingId(branch._id);
    setForm({
      name: branch.name,
      code: branch.code,
      city: branch.city ?? '',
      address: branch.address ?? '',
    });
    setSuccess('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim() || !form.code.trim()) {
      setError('Branch name and branch code are required.');
      return;
    }

    setSaving(true);

    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      city: form.city.trim(),
      address: form.address.trim(),
    };

    try {
      if (editingId) {
        await apiRequest<Branch>(`/branches/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setSuccess('Branch updated successfully.');
      } else {
        await apiRequest<Branch>('/branches', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccess('New branch created successfully.');
      }

      setForm(emptyForm);
      setEditingId(null);
      await loadBranches();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function deactivateBranch(branch: Branch) {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate "${branch.name}"?`,
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');

    try {
      await apiRequest<Branch>(`/branches/${branch._id}/deactivate`, {
        method: 'PATCH',
      });

      setSuccess(`${branch.name} has been deactivated.`);
      await loadBranches();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function activateBranch(branch: Branch) {
    const confirmed = window.confirm(
      `Are you sure you want to reactivate "${branch.name}"?`,
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');

    try {
      await apiRequest<Branch>(`/branches/${branch._id}/activate`, {
        method: 'PATCH',
      });

      setSuccess(`${branch.name} has been reactivated.`);
      await loadBranches();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  if (!user) return null;

  if (user.role !== 'ADMIN_OWNER') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8fc] p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mb-4 text-4xl">🔒</div>
          <h1 className="text-xl font-bold text-slate-900">Access restricted</h1>
          <p className="mt-2 text-sm text-slate-500">
            Only Admin / Owner accounts can manage branches.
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
                {group.items.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${
                      item.label === 'Branches'
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/20'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon name={item.icon} size={18} />
                    <span className="flex-1">{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/20 text-sm font-bold text-blue-300">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{user.name}</p>
              <p className="text-[10px] text-slate-400">Admin / Owner</p>
            </div>
            <Icon name="settings" size={16} />
          </div>
        </div>
      </aside>

      <main className="min-h-screen lg:ml-[250px]">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-xs text-slate-400">Workspace / Management</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Branch Management
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400 sm:flex">
              <Icon name="search" size={15} />
              Branch management
            </div>

            <div className="flex items-center gap-2 border-l border-slate-200 pl-3 sm:pl-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9efff] text-xs font-bold text-blue-700">
                {initials}
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-slate-800">{user.name}</p>
                <p className="text-[10px] text-slate-400">Admin / Owner</p>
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
                Workspace / Management / Branches
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Branches
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Create and manage MOVEERA operating branches.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setSuccess('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
            >
              <Icon name="plus" size={16} />
              Add New Branch
            </button>
          </div>

          <section className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40">
              <p className="text-xs font-medium text-slate-500">Total Branches</p>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                {branches.length}
              </p>
              <p className="mt-2 text-[11px] text-slate-400">Registered locations</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40">
              <p className="text-xs font-medium text-slate-500">Active Branches</p>
              <p className="mt-3 text-3xl font-bold tracking-tight text-emerald-600">
                {activeCount}
              </p>
              <p className="mt-2 text-[11px] text-slate-400">Currently operational</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40">
              <p className="text-xs font-medium text-slate-500">Inactive Branches</p>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-500">
                {inactiveCount}
              </p>
              <p className="mt-2 text-[11px] text-slate-400">Not currently operational</p>
            </div>
          </section>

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

          <section className="mb-6 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {editingId ? 'Edit Branch' : 'Create New Branch'}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {editingId
                    ? 'Update the selected branch information.'
                    : 'Add a new operating location to your organization.'}
                </p>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel editing
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-semibold text-slate-700">
                    Branch Name <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Main Branch"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-semibold text-slate-700">
                    Branch Code <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    minLength={2}
                    maxLength={20}
                    value={form.code}
                    onChange={(e) => updateField('code', e.target.value)}
                    placeholder="e.g. MAIN"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm uppercase outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                  />
                  <span className="mt-1.5 block text-[11px] text-slate-400">
                    Use a unique short code for this branch.
                  </span>
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-semibold text-slate-700">
                    City
                  </span>
                  <input
                    maxLength={100}
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="e.g. Dhaka"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-semibold text-slate-700">
                    Address
                  </span>
                  <input
                    maxLength={250}
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Enter branch address"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                  />
                </label>
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Create Branch'}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">All Branches</h3>
                <p className="mt-1 text-xs text-slate-400">
                  View and manage your registered branches.
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                  <Icon name="search" size={16} />
                </span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search branches..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-slate-400">
                Loading branches...
              </div>
            ) : filteredBranches.length === 0 ? (
              <div className="p-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <Icon name="building" size={22} />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  {search ? 'No matching branches found' : 'No branches created yet'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {search
                    ? 'Try another search term.'
                    : 'Create your first branch using the form above.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-6 py-4">Branch</th>
                      <th className="px-6 py-4">Code</th>
                      <th className="px-6 py-4">Location</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredBranches.map((branch) => (
                      <tr key={branch._id} className="transition hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                              <Icon name="building" size={17} />
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-slate-800">
                                {branch.name}
                              </p>
                              <p className="mt-1 max-w-[230px] truncate text-[10px] text-slate-400">
                                {branch.address || 'No address added'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className="rounded-md bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold tracking-wide text-slate-600">
                            {branch.code}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-xs text-slate-500">
                          {branch.city || '—'}
                        </td>

                        <td className="px-6 py-4">
                          {branch.isActive ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                              Inactive
                            </span>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => startEditing(branch)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                            >
                              <Icon name="edit" size={13} />
                              Edit
                            </button>

                            {branch.isActive ? (
                              <button
                                type="button"
                                onClick={() => void deactivateBranch(branch)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              >
                                <Icon name="ban" size={13} />
                                Deactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void activateBranch(branch)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                              >
                                <Icon name="check-circle" size={13} />
                                Reactivate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-slate-100 px-6 py-3">
              <p className="text-[10px] text-slate-400">
                Showing {filteredBranches.length} of {branches.length} branches
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default function BranchesPage() {
  return (
    <ProtectedRoute>
      <BranchManagementContent />
    </ProtectedRoute>
  );
}

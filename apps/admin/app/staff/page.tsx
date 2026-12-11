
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
import ProtectedRoute from '@/components/ProtectedRoute';
import { apiRequest, type UserRole } from '@/lib/api';

interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchIds: string[];
  isActive: boolean;
  isEmailVerified: boolean;
}

interface Branch {
  _id: string;
  name: string;
  code: string;
  city?: string;
  isActive: boolean;
}

interface UserListResponse {
  success: boolean;
  data: StaffUser[];
}

interface BranchListResponse {
  success: boolean;
  data: Branch[];
}

interface UserMutationResponse {
  success: boolean;
  message?: string;
  data: {
    user: StaffUser;
  };
}

interface StaffForm {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  branchIds: string[];
}

const emptyForm: StaffForm = {
  name: '',
  email: '',
  password: '',
  role: 'STAFF',
  branchIds: [],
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
      { label: 'Staff Management', icon: 'user', href: '/staff' },
      { label: 'Settings', icon: 'settings', href: '#' },
    ],
  },
];

function Icon({
  name,
  size = 18,
}: {
  name: string;
  size?: number;
}) {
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
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'box':
      return (
        <svg {...common}>
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" />
        </svg>
      );
    case 'truck':
      return (
        <svg {...common}>
          <path d="M3 6h12v12H3zM15 10h4l3 4v4h-7" />
          <circle cx="7.5" cy="19" r="1.5" />
          <circle cx="18.5" cy="19" r="1.5" />
        </svg>
      );
    case 'warehouse':
      return (
        <svg {...common}>
          <path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8M3 10h18" />
        </svg>
      );
    case 'route':
      return (
        <svg {...common}>
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="6" r="3" />
          <path d="M8.5 16.5 15.5 8.5" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="10" cy="7" r="4" />
          <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'file':
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8" />
        </svg>
      );
    case 'building':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 21V9h6v12M7 7h.01M17 7h.01M7 12h.01M17 12h.01" />
        </svg>
      );
    case 'user':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M5 21a7 7 0 0 1 14 0" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'edit':
      return (
        <svg {...common}>
          <path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
        </svg>
      );
    case 'ban':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m5.6 5.6 12.8 12.8" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12 4 4L19 6" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...common}>
          <path d="M10 17l5-5-5-5M15 12H3" />
          <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function roleLabel(role: UserRole) {
  switch (role) {
    case 'ADMIN_OWNER':
      return 'Admin / Owner';
    case 'BRANCH_MANAGER':
      return 'Branch Manager';
    default:
      return 'Staff';
  }
}

function StaffManagementContent() {
  const { user, logout } = useAuth();

  const isAdmin = user?.role === 'ADMIN_OWNER';
  const isBranchManager = user?.role === 'BRANCH_MANAGER';

  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  const [form, setForm] = useState<StaffForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [usersResponse, branchesResponse] = await Promise.all([
        apiRequest<UserListResponse>('/users'),
        apiRequest<BranchListResponse>('/users/available-branches'),
      ]);

      setStaff(usersResponse.data);
      setBranches(branchesResponse.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'ADMIN_OWNER' || user.role === 'BRANCH_MANAGER')) {
      void loadData();
    } else if (user) {
      setLoading(false);
    }
  }, [user, loadData]);

  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch._id, branch])),
    [branches],
  );

  const filteredStaff = useMemo(() => {
    const term = search.trim().toLowerCase();

    return staff.filter((member) => {
      const matchesSearch =
        !term ||
        member.name.toLowerCase().includes(term) ||
        member.email.toLowerCase().includes(term);

      const matchesBranch =
        branchFilter === 'ALL' ||
        member.branchIds.includes(branchFilter);

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && member.isActive) ||
        (statusFilter === 'INACTIVE' && !member.isActive);

      return matchesSearch && matchesBranch && matchesStatus;
    });
  }, [staff, search, branchFilter, statusFilter]);

  const activeCount = staff.filter((member) => member.isActive).length;
  const inactiveCount = staff.length - activeCount;

  function updateField<K extends keyof StaffForm>(
    field: K,
    value: StaffForm[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function toggleBranch(branchId: string) {
    setForm((current) => ({
      ...current,
      branchIds: current.branchIds.includes(branchId)
        ? current.branchIds.filter((id) => id !== branchId)
        : [...current.branchIds, branchId],
    }));
  }

  function resetForm() {
    setForm({
      ...emptyForm,
      role: isBranchManager ? 'STAFF' : 'STAFF',
    });
    setEditingId(null);
    setError('');
  }

  function openCreateModal() {
    resetForm();
    setSuccess('');
    setModalOpen(true);
  }

  function startEditing(member: StaffUser) {
    setEditingId(member.id);
    setForm({
      name: member.name,
      email: member.email,
      password: '',
      role: member.role,
      branchIds: [...member.branchIds],
    });
    setError('');
    setSuccess('');
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim() || !form.email.trim()) {
      setError('Name and email address are required.');
      return;
    }

    if (!editingId && form.password.length < 12) {
      setError('Password must contain at least 12 characters.');
      return;
    }

    if (form.role !== 'ADMIN_OWNER' && form.branchIds.length === 0) {
      setError('Assign at least one branch to this account.');
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const payload: {
          name: string;
          email: string;
          role?: UserRole;
          branchIds?: string[];
        } = {
          name: form.name.trim(),
          email: form.email.trim(),
          branchIds: form.branchIds,
        };

        if (isAdmin) {
          payload.role = form.role;
        }

        await apiRequest<UserMutationResponse>(`/users/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });

        setSuccess('User details updated successfully.');
      } else {
        await apiRequest<UserMutationResponse>('/users', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
            role: form.role,
            branchIds: form.branchIds,
          }),
        });

        setSuccess('New user account created successfully.');
      }

      setModalOpen(false);
      resetForm();
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(member: StaffUser) {
    const action = member.isActive ? 'deactivate' : 'activate';

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${member.name}'s account?`,
      )
    ) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      await apiRequest<UserMutationResponse>(
        `/users/${member.id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            isActive: !member.isActive,
          }),
        },
      );

      setSuccess(
        member.isActive
          ? 'User account deactivated.'
          : 'User account activated.',
      );

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  if (!isAdmin && !isBranchManager) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Icon name="ban" size={22} />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Access restricted
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            You do not have permission to access Staff Management.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Return to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[250px] flex-col bg-[#111c35] text-white lg:flex">
        <div className="flex h-[78px] items-center border-b border-white/10 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-sm font-black">
            M
          </div>
          <div className="ml-3">
            <p className="text-[17px] font-extrabold tracking-wide">MOVEERA</p>
            <p className="text-[9px] font-semibold tracking-[0.2em] text-slate-400">
              LOGISTICS MANAGEMENT
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-7">
          {navigation.map((group) => (
            <div key={group.section} className="mb-7">
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.16em] text-slate-500">
                {group.section}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = item.label === 'Staff Management';

                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${
                        active
                          ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/20'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon name={item.icon} size={18} />
                      <span className="flex-1">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-sm font-bold">
              {user?.name?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{user?.name}</p>
              <p className="truncate text-[10px] text-slate-400">
                {user ? roleLabel(user.role) : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => void logout()}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <Icon name="logout" size={16} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-[250px]">
        <header className="sticky top-0 z-20 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
              <Link href="/" className="hover:text-blue-600">
                Dashboard
              </Link>
              <span>/</span>
              <span className="text-slate-600">Staff Management</span>
            </div>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Staff Management
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-800">
                {user?.name}
              </p>
              <p className="text-[10px] text-slate-400">
                {user ? roleLabel(user.role) : ''}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
              {user?.name?.charAt(0).toUpperCase() ?? 'U'}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8">
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Team directory
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage user accounts, roles and branch assignments.
              </p>
            </div>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700"
            >
              <Icon name="plus" size={17} />
              Add new user
            </button>
          </div>

          {error && !modalOpen && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {success}
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Total users
              </p>
              <div className="mt-3 flex items-end justify-between">
                <p className="text-3xl font-bold tracking-tight text-slate-900">
                  {staff.length}
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon name="users" size={20} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Active accounts
              </p>
              <div className="mt-3 flex items-end justify-between">
                <p className="text-3xl font-bold tracking-tight text-emerald-600">
                  {activeCount}
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Icon name="check" size={20} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Inactive accounts
              </p>
              <div className="mt-3 flex items-end justify-between">
                <p className="text-3xl font-bold tracking-tight text-slate-500">
                  {inactiveCount}
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                  <Icon name="ban" size={20} />
                </div>
              </div>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    All users
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {filteredStaff.length} user
                    {filteredStaff.length === 1 ? '' : 's'} found
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="relative sm:col-span-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      <Icon name="search" size={16} />
                    </span>
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search name or email..."
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <select
                    value={branchFilter}
                    onChange={(event) => setBranchFilter(event.target.value)}
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600 outline-none focus:border-blue-400"
                  >
                    <option value="ALL">All branches</option>
                    {branches.map((branch) => (
                      <option key={branch._id} value={branch._id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600 outline-none focus:border-blue-400"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Loading users...
              </div>
            ) : filteredStaff.length === 0 ? (
              <div className="p-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Icon name="users" size={22} />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  No users found
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Try changing your search or filters, or add a new user.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left">
                  <thead className="bg-slate-50/80">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-4">User</th>
                      <th className="px-5 py-4">Role</th>
                      <th className="px-5 py-4">Assigned branches</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4">Email verified</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStaff.map((member) => {
                      const isSelf = member.id === user?.id;
                      const canManage =
                        !isSelf &&
                        (isAdmin ||
                          (isBranchManager && member.role === 'STAFF'));

                      return (
                        <tr
                          key={member.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">
                                {member.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-slate-800">
                                  {member.name}
                                  {isSelf && (
                                    <span className="ml-2 text-[10px] font-medium text-blue-600">
                                      You
                                    </span>
                                  )}
                                </p>
                                <p className="mt-1 text-[11px] text-slate-400">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600">
                              {roleLabel(member.role)}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex max-w-[220px] flex-wrap gap-1.5">
                              {member.branchIds.length === 0 ? (
                                <span className="text-[11px] text-slate-400">
                                  No branch assigned
                                </span>
                              ) : (
                                member.branchIds.map((branchId) => {
                                  const branch = branchMap.get(branchId);

                                  return (
                                    <span
                                      key={branchId}
                                      className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-medium text-blue-700"
                                    >
                                      {branch?.name ?? 'Assigned branch'}
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                                member.isActive
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  member.isActive
                                    ? 'bg-emerald-500'
                                    : 'bg-slate-400'
                                }`}
                              />
                              {member.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`text-[11px] font-medium ${
                                member.isEmailVerified
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }`}
                            >
                              {member.isEmailVerified
                                ? 'Verified'
                                : 'Not verified'}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              {canManage && (
                                <>
                                  <button
                                    onClick={() => startEditing(member)}
                                    title="Edit user"
                                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                  >
                                    <Icon name="edit" size={14} />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    onClick={() => void toggleStatus(member)}
                                    title={
                                      member.isActive
                                        ? 'Deactivate user'
                                        : 'Activate user'
                                    }
                                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                      member.isActive
                                        ? 'border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600'
                                        : 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                                    }`}
                                  >
                                    <Icon
                                      name={member.isActive ? 'ban' : 'check'}
                                      size={15}
                                    />
                                  </button>
                                </>
                              )}

                              {!canManage && (
                                <span className="px-2 py-2 text-[10px] text-slate-400">
                                  {isSelf ? 'Your account' : 'View only'}
                                </span>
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
          </section>

          <p className="mt-4 text-[11px] text-slate-400">
            Access is restricted by your assigned role and branch permissions.
          </p>
        </main>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingId ? 'Edit user account' : 'Create new user'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingId
                    ? 'Update account details and branch assignments.'
                    : 'Create a new account for your MOVEERA team.'}
                </p>
              </div>
              <button
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-5">
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Full name *
                    </span>
                    <input
                      required
                      minLength={2}
                      maxLength={100}
                      value={form.name}
                      onChange={(event) =>
                        updateField('name', event.target.value)
                      }
                      placeholder="Enter full name"
                      className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Email address *
                    </span>
                    <input
                      required
                      type="email"
                      maxLength={254}
                      value={form.email}
                      onChange={(event) =>
                        updateField('email', event.target.value)
                      }
                      placeholder="name@example.com"
                      className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                </div>

                {!editingId && (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Initial password *
                    </span>
                    <input
                      required
                      type="password"
                      minLength={12}
                      maxLength={128}
                      value={form.password}
                      onChange={(event) =>
                        updateField('password', event.target.value)
                      }
                      placeholder="Minimum 12 characters"
                      autoComplete="new-password"
                      className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                    <span className="mt-1.5 block text-[11px] text-slate-400">
                      Share the initial password securely with the new user.
                    </span>
                  </label>
                )}

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                    User role *
                  </span>
                  <select
                    value={form.role}
                    onChange={(event) =>
                      updateField('role', event.target.value as UserRole)
                    }
                    disabled={isBranchManager || (editingId !== null && !isAdmin)}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    {isAdmin ? (
                      <>
                        <option value="ADMIN_OWNER">Admin / Owner</option>
                        <option value="BRANCH_MANAGER">Branch Manager</option>
                        <option value="STAFF">Staff</option>
                      </>
                    ) : (
                      <option value="STAFF">Staff</option>
                    )}
                  </select>
                  {isBranchManager && (
                    <span className="mt-1.5 block text-[11px] text-slate-400">
                      Branch Managers can create and manage Staff accounts only.
                    </span>
                  )}
                </label>

                {form.role !== 'ADMIN_OWNER' && (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Assign branches *
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {form.branchIds.length} selected
                      </span>
                    </div>

                    {branches.length === 0 ? (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                        No active accessible branches are available. Create or activate a branch before assigning this account.
                      </div>
                    ) : (
                      <div className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                        {branches.map((branch) => (
                          <label
                            key={branch._id}
                            className="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 transition hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={form.branchIds.includes(branch._id)}
                              onChange={() => toggleBranch(branch._id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>
                              <span className="block text-xs font-semibold text-slate-700">
                                {branch.name}
                              </span>
                              <span className="mt-0.5 block text-[10px] text-slate-400">
                                {branch.code}
                                {branch.city ? ` · ${branch.city}` : ''}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    resetForm();
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save changes'
                      : 'Create account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StaffManagementPage() {
  return (
    <ProtectedRoute>
      <StaffManagementContent />
    </ProtectedRoute>
  );
}


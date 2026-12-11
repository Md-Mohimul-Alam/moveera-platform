'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppSidebar from '@/components/AppSidebar';
import { apiRequest } from '@/lib/api';

interface CompanySettings {
  name: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  logo: string;
}

interface PricingSettings {
  currency: 'BDT' | 'USD' | 'CNY';
  quotationValidityDays: number;
  defaultShippingCharge: number;
  defaultDiscountPercentage: number;
  defaultTaxPercentage: number;
}

interface Settings {
  _id?: string;
  company: CompanySettings;
  pricing: PricingSettings;
  allowStaffShipmentStatusUpdates: boolean;
  requireShipmentStatusNoteForExceptions: boolean;
  internalOperationalNotice: string;
  updatedAt?: string;
  updatedBy?: {
    name?: string;
    email?: string;
  } | string;
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

const defaultSettings: Settings = {
  company: {
    name: 'MOVEERA Logistics',
    email: '',
    phone: '',
    website: '',
    address: '',
    logo: '',
  },
  pricing: {
    currency: 'BDT',
    quotationValidityDays: 30,
    defaultShippingCharge: 0,
    defaultDiscountPercentage: 0,
    defaultTaxPercentage: 0,
  },
  allowStaffShipmentStatusUpdates: true,
  requireShipmentStatusNoteForExceptions: true,
  internalOperationalNotice: '',
};

function getError(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function SettingsContent() {
  const { user, logout } = useAuth();

  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isAdmin = user?.role === 'ADMIN_OWNER';

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await apiRequest<Envelope<Settings>>('/settings');
      setSettings({
        ...defaultSettings,
        ...response.data,
        company: {
          ...defaultSettings.company,
          ...response.data.company,
        },
        pricing: {
          ...defaultSettings.pricing,
          ...response.data.pricing,
        },
      });
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadSettings();
    } else {
      setLoading(false);
    }
  }, [user, loadSettings]);

  function updateCompany(
    field: keyof CompanySettings,
    value: string,
  ) {
    setSettings((current) => ({
      ...current,
      company: {
        ...current.company,
        [field]: value,
      },
    }));
  }

  function updatePricing<K extends keyof PricingSettings>(
    field: K,
    value: PricingSettings[K],
  ) {
    setSettings((current) => ({
      ...current,
      pricing: {
        ...current.pricing,
        [field]: value,
      },
    }));
  }

  function updateSetting<K extends keyof Settings>(
    field: K,
    value: Settings[K],
  ) {
    setSettings((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isAdmin) return;

    setError('');
    setSuccess('');

    if (
      settings.pricing.defaultDiscountPercentage < 0 ||
      settings.pricing.defaultDiscountPercentage > 100 ||
      settings.pricing.defaultTaxPercentage < 0 ||
      settings.pricing.defaultTaxPercentage > 100
    ) {
      setError('Discount and tax percentages must be between 0 and 100.');
      return;
    }

    if (
      settings.pricing.quotationValidityDays < 1 ||
      settings.pricing.quotationValidityDays > 365
    ) {
      setError('Quotation validity must be between 1 and 365 days.');
      return;
    }

    setSaving(true);

    const payload = {
      company: settings.company,
      pricing: settings.pricing,
      allowStaffShipmentStatusUpdates:
        settings.allowStaffShipmentStatusUpdates,
      requireShipmentStatusNoteForExceptions:
        settings.requireShipmentStatusNoteForExceptions,
      internalOperationalNotice: settings.internalOperationalNotice,
    };

    try {
      const response = await apiRequest<Envelope<Settings>>('/settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      if (response.data) {
        setSettings((current) => ({
          ...current,
          ...response.data,
          company: {
            ...current.company,
            ...response.data.company,
          },
          pricing: {
            ...current.pricing,
            ...response.data.pricing,
          },
        }));
      }

      setSuccess('Settings saved successfully.');
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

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
            <p className="text-xs text-slate-400">Workspace / Management</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Settings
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
                  {isAdmin
                    ? 'Admin / Owner'
                    : user.role === 'BRANCH_MANAGER'
                      ? 'Branch Manager'
                      : 'Staff'}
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

        <div className="mx-auto max-w-[1200px] p-5 sm:p-8">
          <div className="mb-7">
            <p className="text-sm text-slate-500">Workspace / Management / Settings</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Organization Settings
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage company information, quotation defaults and operational preferences.
            </p>
          </div>

          {!isAdmin && (
            <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
              You have read-only access to organization settings. Contact an Admin / Owner to make changes.
            </div>
          )}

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

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
              Loading organization settings...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
                  <h3 className="text-sm font-bold text-slate-900">Company Profile</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Basic company information used across the platform.
                  </p>
                </div>

                <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                  {([
                    ['name', 'Company name'],
                    ['email', 'Company email'],
                    ['phone', 'Contact phone'],
                    ['website', 'Website'],
                    ['logo', 'Logo URL'],
                    ['address', 'Company address'],
                  ] as const).map(([field, label]) => (
                    <label key={field} className="block text-xs font-semibold text-slate-700">
                      {label}
                      <input
                        value={settings.company[field]}
                        onChange={(event) => updateCompany(field, event.target.value)}
                        disabled={!isAdmin}
                        maxLength={field === 'address' ? 500 : 250}
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm font-normal outline-none transition focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                      />
                    </label>
                  ))}
                </div>
              </section>

              <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
                  <h3 className="text-sm font-bold text-slate-900">Quotation & Pricing Defaults</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Default values used when preparing new customer quotations.
                  </p>
                </div>

                <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                  <label className="block text-xs font-semibold text-slate-700">
                    Default currency
                    <select
                      value={settings.pricing.currency}
                      onChange={(event) => updatePricing('currency', event.target.value as PricingSettings['currency'])}
                      disabled={!isAdmin}
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-blue-500 disabled:bg-slate-50"
                    >
                      <option value="BDT">BDT — Bangladeshi Taka</option>
                      <option value="USD">USD — US Dollar</option>
                      <option value="CNY">CNY — Chinese Yuan</option>
                    </select>
                  </label>

                  <label className="block text-xs font-semibold text-slate-700">
                    Quotation validity (days)
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={settings.pricing.quotationValidityDays}
                      onChange={(event) => updatePricing('quotationValidityDays', Number(event.target.value))}
                      disabled={!isAdmin}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm font-normal outline-none focus:border-blue-500 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-slate-700">
                    Default shipping charge
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settings.pricing.defaultShippingCharge}
                      onChange={(event) => updatePricing('defaultShippingCharge', Number(event.target.value))}
                      disabled={!isAdmin}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm font-normal outline-none focus:border-blue-500 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-slate-700">
                    Default discount (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={settings.pricing.defaultDiscountPercentage}
                      onChange={(event) => updatePricing('defaultDiscountPercentage', Number(event.target.value))}
                      disabled={!isAdmin}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm font-normal outline-none focus:border-blue-500 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                    Default tax (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={settings.pricing.defaultTaxPercentage}
                      onChange={(event) => updatePricing('defaultTaxPercentage', Number(event.target.value))}
                      disabled={!isAdmin}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm font-normal outline-none focus:border-blue-500 disabled:bg-slate-50 sm:max-w-[calc(50%-0.625rem)]"
                    />
                    <span className="mt-1.5 block text-[11px] font-normal text-slate-400">
                      These are defaults only. Review applicable tax and pricing rules before issuing quotations.
                    </span>
                  </label>
                </div>
              </section>

              <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
                  <h3 className="text-sm font-bold text-slate-900">Operational Preferences</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Configure operational controls for staff shipment updates.
                  </p>
                </div>

                <div className="space-y-5 p-5 sm:p-6">
                  <label className="flex items-start justify-between gap-5">
                    <span>
                      <span className="block text-xs font-semibold text-slate-800">
                        Allow staff to update shipment statuses
                      </span>
                      <span className="mt-1 block max-w-xl text-[11px] text-slate-400">
                        When enabled, Staff accounts can perform permitted shipment status updates.
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.allowStaffShipmentStatusUpdates}
                      onChange={(event) => updateSetting('allowStaffShipmentStatusUpdates', event.target.checked)}
                      disabled={!isAdmin}
                      className="mt-1 h-4 w-4 shrink-0 accent-blue-600 disabled:opacity-50"
                    />
                  </label>

                  <div className="border-t border-slate-100" />

                  <label className="flex items-start justify-between gap-5">
                    <span>
                      <span className="block text-xs font-semibold text-slate-800">
                        Require notes for exceptional shipment statuses
                      </span>
                      <span className="mt-1 block max-w-xl text-[11px] text-slate-400">
                        Require an explanation when a shipment is delayed, held, returned or otherwise marked with an exception.
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.requireShipmentStatusNoteForExceptions}
                      onChange={(event) => updateSetting('requireShipmentStatusNoteForExceptions', event.target.checked)}
                      disabled={!isAdmin}
                      className="mt-1 h-4 w-4 shrink-0 accent-blue-600 disabled:opacity-50"
                    />
                  </label>

                  <div className="border-t border-slate-100" />

                  <label className="block text-xs font-semibold text-slate-700">
                    Internal operational notice
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={settings.internalOperationalNotice}
                      onChange={(event) => updateSetting('internalOperationalNotice', event.target.value)}
                      disabled={!isAdmin}
                      placeholder="Write an internal notice for your operations team..."
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm font-normal outline-none focus:border-blue-500 disabled:bg-slate-50"
                    />
                    <span className="mt-1.5 block text-[11px] font-normal text-slate-400">
                      Maximum 2,000 characters.
                    </span>
                  </label>
                </div>
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-slate-400">
                  {settings.updatedAt
                    ? `Last updated: ${new Date(settings.updatedAt).toLocaleString()}`
                    : 'Settings have not been updated yet.'}
                </p>

                {isAdmin && (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccess('');
                        void loadSettings();
                      }}
                      disabled={saving}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Discard changes
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : 'Save Settings'}
                    </button>
                  </div>
                )}
              </div>
            </form>
          )}

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
            <span>© MOVEERA Logistics. All rights reserved.</span>
            <span>Admin Portal · Version 1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsContent />
    </ProtectedRoute>
  );
}


'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Building2,
  Calculator,
  Settings2,
  ShieldCheck,
  Save,
  RotateCcw,
  Globe,
  Mail,
  Phone,
  MapPin,
  Image as ImageIcon,
  Clock,
  Info,
  AlertCircle,
  CheckCircle2,
  Loader2,
  FileText,
  UserRound,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import PageHeader from '@/components/PageHeader';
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

const inputClass =
  'mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#153B56] focus:ring-2 focus:ring-[#153B56]/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';

const labelClass = 'block text-xs font-semibold text-slate-700';

function getError(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

function getUpdatedBy(
  updatedBy: Settings['updatedBy'],
): string {
  if (!updatedBy) return 'Not available';

  if (typeof updatedBy === 'string') return updatedBy;

  return updatedBy.name || updatedBy.email || 'Not available';
}

function normalizeSettings(data?: Partial<Settings>): Settings {
  return {
    ...defaultSettings,
    ...data,
    company: {
      ...defaultSettings.company,
      ...data?.company,
    },
    pricing: {
      ...defaultSettings.pricing,
      ...data?.pricing,
    },
  };
}

function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#153B56]/[0.07] text-[#153B56]">
          <Icon size={19} />
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {description}
          </p>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {children}
      </div>
    </section>
  );
}

function Field({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <label className={labelClass}>
      <span className="flex items-center gap-2">
        {Icon && <Icon size={14} className="text-slate-400" />}
        {label}
      </span>
      {children}
    </label>
  );
}

function Toggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-[#153B56]/10 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-[#153B56]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function SettingsContent() {
  const { user } = useAuth();

  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [savedSettings, setSavedSettings] =
    useState<Settings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isAdmin = user?.role === 'ADMIN_OWNER';

  const hasChanges = useMemo(
    () =>
      JSON.stringify(settings) !== JSON.stringify(savedSettings),
    [settings, savedSettings],
  );

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await apiRequest<Envelope<Settings>>(
        '/settings',
      );

      const normalized = normalizeSettings(response.data);

      setSettings(normalized);
      setSavedSettings(normalized);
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

  useEffect(() => {
    if (!hasChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener(
        'beforeunload',
        handleBeforeUnload,
      );
    };
  }, [hasChanges]);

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

    setSuccess('');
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

    setSuccess('');
  }

  function updateSetting<K extends keyof Settings>(
    field: K,
    value: Settings[K],
  ) {
    setSettings((current) => ({
      ...current,
      [field]: value,
    }));

    setSuccess('');
  }

  function validateSettings(): string | null {
    const { company, pricing } = settings;

    if (!company.name.trim()) {
      return 'Company name is required.';
    }

    if (
      company.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(company.email)
    ) {
      return 'Please enter a valid company email address.';
    }

    if (
      company.website &&
      !/^https?:\/\/.+/i.test(company.website)
    ) {
      return 'Website must start with https:// or http://.';
    }

    if (
      pricing.quotationValidityDays < 1 ||
      pricing.quotationValidityDays > 365 ||
      !Number.isInteger(pricing.quotationValidityDays)
    ) {
      return 'Quotation validity must be between 1 and 365 days.';
    }

    if (
      !Number.isFinite(pricing.defaultShippingCharge) ||
      pricing.defaultShippingCharge < 0
    ) {
      return 'Default shipping charge cannot be negative.';
    }

    if (
      !Number.isFinite(pricing.defaultDiscountPercentage) ||
      pricing.defaultDiscountPercentage < 0 ||
      pricing.defaultDiscountPercentage > 100
    ) {
      return 'Discount percentage must be between 0 and 100.';
    }

    if (
      !Number.isFinite(pricing.defaultTaxPercentage) ||
      pricing.defaultTaxPercentage < 0 ||
      pricing.defaultTaxPercentage > 100
    ) {
      return 'Tax percentage must be between 0 and 100.';
    }

    if (settings.internalOperationalNotice.length > 2000) {
      return 'Operational notice cannot exceed 2,000 characters.';
    }

    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isAdmin || saving || !hasChanges) return;

    setError('');
    setSuccess('');

    const validationError = validateSettings();

    if (validationError) {
      setError(validationError);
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
      internalOperationalNotice:
        settings.internalOperationalNotice,
    };

    try {
      const response = await apiRequest<Envelope<Settings>>(
        '/settings',
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
        },
      );

      const normalized = normalizeSettings({
        ...settings,
        ...response.data,
      });

      setSettings(normalized);
      setSavedSettings(normalized);

      setSuccess(
        response.message || 'Settings saved successfully.',
      );
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  function handleDiscard() {
    if (
      hasChanges &&
      !window.confirm(
        'Discard all unsaved changes? This action cannot be undone.',
      )
    ) {
      return;
    }

    setSettings(savedSettings);
    setError('');
    setSuccess('');
  }

  if (!user) return null;

  const updatedBy = getUpdatedBy(settings.updatedBy);

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-slate-800">
      <AppSidebar role={user.role} userName={user.name} />

      <main className="min-h-screen lg:ml-64">
        <PageHeader
          title="Settings"
          section="Workspace / Management"
        />

        <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">

          {/* Page heading */}

          <div className="mb-7">
            <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
              <span>Workspace</span>
              <span>/</span>
              <span>Management</span>
              <span>/</span>
              <span className="font-semibold text-[#153B56]">
                Settings
              </span>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#153B56] text-white shadow-sm">
                    <Settings2 size={20} />
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                      Organization Settings
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Configure your MOVEERA workspace and operations.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <ShieldCheck
                  size={16}
                  className="text-[#153B56]"
                />
                <span className="text-xs font-semibold text-slate-600">
                  {isAdmin ? 'Administrator Access' : 'Read-only Access'}
                </span>
              </div>
            </div>
          </div>

          {/* Read-only notice */}

          {!isAdmin && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
              <Info size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">
                  Read-only organization settings
                </p>
                <p className="mt-1 text-xs leading-relaxed">
                  You can view organization configuration, but only
                  the Admin / Owner can make changes.
                </p>
              </div>
            </div>
          )}

          {/* Error message */}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* Success message */}

          {success && (
            <div
              role="status"
              className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700"
            >
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <p className="text-sm">{success}</p>
            </div>
          )}

          {/* Unsaved changes indicator */}

          {!loading && isAdmin && hasChanges && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-[#B99559]/30 bg-[#B99559]/10 px-4 py-3 text-xs font-medium text-[#80612d]">
              <AlertCircle size={15} />
              You have unsaved changes. Remember to save before leaving.
            </div>
          )}

          {loading ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <Loader2
                size={28}
                className="animate-spin text-[#153B56]"
              />
              <p className="mt-4 text-sm font-medium text-slate-600">
                Loading organization settings...
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Please wait while we retrieve your configuration.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-6"
            >

              {/* Company profile */}

              <SettingsSection
                icon={Building2}
                title="Company Profile"
                description="Basic company information used across the MOVEERA platform."
              >
                <div className="grid gap-5 sm:grid-cols-2">

                  <Field label="Company name" icon={Building2}>
                    <input
                      value={settings.company.name}
                      onChange={(event) =>
                        updateCompany('name', event.target.value)
                      }
                      disabled={!isAdmin}
                      required
                      maxLength={250}
                      placeholder="MOVEERA Logistics"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Company email" icon={Mail}>
                    <input
                      type="email"
                      value={settings.company.email}
                      onChange={(event) =>
                        updateCompany('email', event.target.value)
                      }
                      disabled={!isAdmin}
                      maxLength={250}
                      placeholder="contact@moveera.com"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Contact phone" icon={Phone}>
                    <input
                      type="tel"
                      value={settings.company.phone}
                      onChange={(event) =>
                        updateCompany('phone', event.target.value)
                      }
                      disabled={!isAdmin}
                      maxLength={50}
                      placeholder="+880..."
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Company website" icon={Globe}>
                    <input
                      type="url"
                      value={settings.company.website}
                      onChange={(event) =>
                        updateCompany('website', event.target.value)
                      }
                      disabled={!isAdmin}
                      maxLength={250}
                      placeholder="https://moveera.com"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Company logo URL" icon={ImageIcon}>
                    <input
                      type="url"
                      value={settings.company.logo}
                      onChange={(event) =>
                        updateCompany('logo', event.target.value)
                      }
                      disabled={!isAdmin}
                      maxLength={500}
                      placeholder="https://example.com/logo.png"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Company address" icon={MapPin}>
                    <input
                      value={settings.company.address}
                      onChange={(event) =>
                        updateCompany('address', event.target.value)
                      }
                      disabled={!isAdmin}
                      maxLength={500}
                      placeholder="Enter company address"
                      className={inputClass}
                    />
                  </Field>

                </div>
              </SettingsSection>

              {/* Pricing */}

              <SettingsSection
                icon={Calculator}
                title="Quotation & Pricing Defaults"
                description="Default pricing values used when preparing customer quotations."
              >
                <div className="grid gap-5 sm:grid-cols-2">

                  <Field label="Default currency">
                    <select
                      value={settings.pricing.currency}
                      onChange={(event) =>
                        updatePricing(
                          'currency',
                          event.target.value as PricingSettings['currency'],
                        )
                      }
                      disabled={!isAdmin}
                      className={inputClass}
                    >
                      <option value="BDT">
                        BDT — Bangladeshi Taka
                      </option>
                      <option value="USD">
                        USD — US Dollar
                      </option>
                      <option value="CNY">
                        CNY — Chinese Yuan
                      </option>
                    </select>
                  </Field>

                  <Field label="Quotation validity (days)" icon={Clock}>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      step="1"
                      value={settings.pricing.quotationValidityDays}
                      onChange={(event) =>
                        updatePricing(
                          'quotationValidityDays',
                          Number(event.target.value),
                        )
                      }
                      disabled={!isAdmin}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Default shipping charge">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settings.pricing.defaultShippingCharge}
                      onChange={(event) =>
                        updatePricing(
                          'defaultShippingCharge',
                          Number(event.target.value),
                        )
                      }
                      disabled={!isAdmin}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Default discount (%)">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={settings.pricing.defaultDiscountPercentage}
                      onChange={(event) =>
                        updatePricing(
                          'defaultDiscountPercentage',
                          Number(event.target.value),
                        )
                      }
                      disabled={!isAdmin}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Default tax (%)">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={settings.pricing.defaultTaxPercentage}
                      onChange={(event) =>
                        updatePricing(
                          'defaultTaxPercentage',
                          Number(event.target.value),
                        )
                      }
                      disabled={!isAdmin}
                      className={inputClass}
                    />
                  </Field>

                </div>

                <div className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3">
                  <Info
                    size={15}
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    These values are quotation defaults only. Review
                    applicable tax and pricing rules before issuing
                    quotations. Changing these settings does not
                    automatically recalculate existing quotations.
                  </p>
                </div>
              </SettingsSection>

              {/* Operational preferences */}

              <SettingsSection
                icon={Settings2}
                title="Operational Preferences"
                description="Control staff shipment permissions and operational requirements."
              >
                <div className="space-y-5">

                  <div className="flex items-center justify-between gap-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                        <ShieldCheck size={17} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          Allow staff to update shipment statuses
                        </p>
                        <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
                          When enabled, Staff accounts can perform
                          permitted shipment status updates and
                          China Warehouse stage updates.
                        </p>
                        <p className="mt-2 text-[11px] font-medium text-slate-400">
                          {settings.allowStaffShipmentStatusUpdates
                            ? 'Staff status updates are enabled.'
                            : 'Staff status updates are disabled.'}
                        </p>
                      </div>
                    </div>

                    <Toggle
                      checked={settings.allowStaffShipmentStatusUpdates}
                      onChange={(checked) =>
                        updateSetting(
                          'allowStaffShipmentStatusUpdates',
                          checked,
                        )
                      }
                      disabled={!isAdmin}
                    />
                  </div>

                  <div className="border-t border-slate-100" />

                  <div className="flex items-center justify-between gap-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                        <FileText size={17} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          Require notes for exceptional shipment statuses
                        </p>
                        <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
                          Require an explanation when a shipment is
                          delayed, held, returned or marked as failed
                          delivery.
                        </p>
                        <p className="mt-2 text-[11px] font-medium text-slate-400">
                          {settings.requireShipmentStatusNoteForExceptions
                            ? 'Exception notes are mandatory.'
                            : 'Exception notes are optional.'}
                        </p>
                      </div>
                    </div>

                    <Toggle
                      checked={settings.requireShipmentStatusNoteForExceptions}
                      onChange={(checked) =>
                        updateSetting(
                          'requireShipmentStatusNoteForExceptions',
                          checked,
                        )
                      }
                      disabled={!isAdmin}
                    />
                  </div>

                  <div className="border-t border-slate-100" />

                  <div>
                    <label className={labelClass}>
                      <span className="flex items-center gap-2">
                        <FileText
                          size={14}
                          className="text-slate-400"
                        />
                        Internal operational notice
                      </span>

                      <textarea
                        rows={4}
                        maxLength={2000}
                        value={settings.internalOperationalNotice}
                        onChange={(event) =>
                          updateSetting(
                            'internalOperationalNotice',
                            event.target.value,
                          )
                        }
                        disabled={!isAdmin}
                        placeholder="Write an internal notice for your operations team..."
                        className={inputClass + ' resize-y'}
                      />
                    </label>

                    <div className="mt-2 flex justify-between gap-3">
                      <p className="text-[11px] text-slate-400">
                        Internal operational communication.
                      </p>

                      <p
                        className={`text-[11px] font-medium ${
                          settings.internalOperationalNotice.length >= 1900
                            ? 'text-amber-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {settings.internalOperationalNotice.length}/2000
                      </p>
                    </div>
                  </div>

                </div>
              </SettingsSection>

              {/* Update information */}

              <section className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">

                  <div className="flex flex-wrap gap-x-7 gap-y-3">

                    <div>
                      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        <Clock size={12} />
                        Last updated
                      </p>

                      <p className="mt-1 text-xs font-medium text-slate-700">
                        {settings.updatedAt
                          ? new Date(settings.updatedAt).toLocaleString()
                          : 'Not updated yet'}
                      </p>
                    </div>

                    <div>
                      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        <UserRound size={12} />
                        Updated by
                      </p>

                      <p className="mt-1 text-xs font-medium text-slate-700">
                        {updatedBy}
                      </p>
                    </div>

                  </div>

                  {hasChanges && isAdmin && (
                    <span className="rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-semibold text-amber-700">
                      Unsaved changes
                    </span>
                  )}

                </div>
              </section>

              {/* Actions */}

              {isAdmin && (
                <div className="sticky bottom-0 z-20 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                  <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3">

                    <p className="text-xs text-slate-500">
                      {hasChanges
                        ? 'Review your changes before saving.'
                        : 'All settings are up to date.'}
                    </p>

                    <div className="flex gap-3">

                      <button
                        type="button"
                        onClick={handleDiscard}
                        disabled={saving || !hasChanges}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <RotateCcw size={14} />
                        Discard
                      </button>

                      <button
                        type="submit"
                        disabled={saving || !hasChanges}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#153B56] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#153B56]/15 transition hover:bg-[#102e43] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saving ? (
                          <>
                            <Loader2
                              size={15}
                              className="animate-spin"
                            />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save size={15} />
                            Save Settings
                          </>
                        )}
                      </button>

                    </div>
                  </div>
                </div>
              )}

            </form>
          )}

          {/* Footer */}

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
            <span>
              © {new Date().getFullYear()} MOVEERA Logistics. All rights reserved.
            </span>
            <span>
              Admin Portal · Version 1.0
            </span>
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

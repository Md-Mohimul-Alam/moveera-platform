
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@moveera/shared';

interface AppSidebarProps {
  role?: UserRole;
  userName?: string;
  isPublic?: boolean;
}

interface NavigationItem {
  label: string;
  href: string;
}

interface NavigationGroup {
  title: string;
  items: NavigationItem[];
}

export default function AppSidebar({
  role,
  userName,
  isPublic = false,
}: AppSidebarProps) {
  const pathname = usePathname();

  const isAdmin = role === 'ADMIN_OWNER';
  const isManager = role === 'BRANCH_MANAGER';
  const canManageCommercial = isAdmin || isManager;

  const navigation: NavigationGroup[] = isPublic
    ? [
        {
          title: 'Operations',
          items: [{ label: 'Tracking', href: '/tracking' }],
        },
      ]
    : [
        {
          title: 'Overview',
          items: [{ label: 'Dashboard', href: '/' }],
        },
        {
          title: 'Operations',
          items: [
            { label: 'Shipments', href: '/shipments' },
            { label: 'China Warehouse', href: '/warehouse' },
            { label: 'Tracking', href: '/tracking' },
            { label: 'Domestic Delivery', href: '#' },
          ],
        },
        ...(canManageCommercial
          ? [
              {
                title: 'Commercial',
                items: [
                  { label: 'Quote Inquiries', href: '/quote-inquiries' },
                  { label: 'Quotations', href: '/quotations' },
                  { label: 'Orders', href: '/orders' },
                ],
              },
            ]
          : []),
      ];

  const managementItems: NavigationItem[] = isPublic
    ? []
    : [
        ...(isAdmin ? [{ label: 'Branches', href: '/branches' }] : []),
        ...(isAdmin || isManager
          ? [{ label: 'Staff Management', href: '/staff' }]
          : []),
        ...(isAdmin ? [{ label: 'Settings', href: '/settings' }] : []),
      ];

  const roleLabel = isPublic
    ? 'Public Access'
    : isAdmin
      ? 'Admin / Owner'
      : isManager
        ? 'Branch Manager'
        : role === 'STAFF'
          ? 'Staff'
          : 'Public Access';

  const isItemActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '#') return false;

    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderItem = (item: NavigationItem) => {
    const active = isItemActive(item.href);
    const disabled = item.href === '#';

    return (
      <Link
        key={item.label}
        href={item.href}
        aria-disabled={disabled}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
        className={`group mt-1 flex items-center rounded-lg border-l-2 px-3 py-2.5 text-sm transition-all duration-200 ${
          active
            ? 'border-[#c6a66b] bg-[#245448] font-semibold text-white shadow-md shadow-black/10'
            : disabled
              ? 'cursor-not-allowed border-transparent text-white/35'
              : 'border-transparent text-white/70 hover:bg-white/10 hover:text-white'
        }`}
      >
        <span className="flex-1">{item.label}</span>

        {active && (
          <span className="h-1.5 w-1.5 rounded-full bg-[#c6a66b]" />
        )}

        {disabled && (
          <span className="text-[9px] uppercase tracking-wider text-white/30">
            Soon
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-[#102f29] text-white lg:flex">
      <div className="border-b border-white/10 px-7 py-6">
        <h1 className="text-2xl font-bold tracking-[0.18em]">
          MOVEERA
        </h1>

        <p className="mt-2 text-[10px] tracking-[0.25em] text-white/45">
          LOGISTICS MANAGEMENT
        </p>

        <div className="mt-5 h-1 w-12 rounded-full bg-[#c6a66b]" />
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c6a66b]">
              {group.title}
            </p>

            {group.items.map(renderItem)}
          </div>
        ))}

        {managementItems.length > 0 && (
          <div>
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c6a66b]">
              Management
            </p>

            {managementItems.map(renderItem)}
          </div>
        )}
      </nav>

      <div className="border-t border-white/10 px-6 py-5">
        <div className="mb-2 h-1 w-8 rounded-full bg-[#c6a66b]" />

        <p className="truncate text-sm font-semibold text-white">
          {isPublic ? 'Public Tracking' : userName || 'MOVEERA'}
        </p>

        <p className="mt-1 text-xs text-white/50">
          {roleLabel}
        </p>

        <p className="mt-4 text-[9px] uppercase tracking-[0.15em] text-white/30">
          MOVEERA Logistics Portal
        </p>
      </div>
    </aside>
  );
}

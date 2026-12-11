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
            { label: 'China Warehouse', href: '#' },
            { label: 'Tracking', href: '/tracking' },
            { label: 'Domestic Delivery', href: '#' },
          ],
        },
        ...(canManageCommercial
          ? [
              {
                title: 'Commercial',
                items: [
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
        ...(isAdmin
          ? [{ label: 'Branches', href: '/branches' }]
          : []),
        ...(isAdmin || isManager
          ? [{ label: 'Staff Management', href: '/staff' }]
          : []),
        ...(isAdmin
          ? [{ label: 'Settings', href: '/settings' }]
          : []),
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

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  };

  const renderItem = (item: NavigationItem) => {
    const active = isItemActive(item.href);

    return (
      <Link
        key={item.label}
        href={item.href}
        className={`mt-1 flex items-center rounded-lg px-3 py-2.5 text-sm transition ${
          active
            ? 'bg-blue-600 font-medium text-white shadow-lg shadow-blue-950/20'
            : item.href === '#'
              ? 'cursor-not-allowed text-slate-500'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
        }`}
        aria-disabled={item.href === '#'}
        onClick={(event) => {
          if (item.href === '#') event.preventDefault();
        }}
      >
        <span className="flex-1">{item.label}</span>

        {active && (
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
        )}
      </Link>
    );
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-[#111c35] text-white lg:flex">
      <div className="border-b border-white/10 px-7 py-6">
        <h1 className="text-2xl font-bold tracking-[0.18em]">
          MOVEERA
        </h1>

        <p className="mt-1 text-xs text-slate-400">
          Logistics Management
        </p>
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              {group.title}
            </p>

            {group.items.map(renderItem)}
          </div>
        ))}

        {managementItems.length > 0 && (
          <div>
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              Management
            </p>

            {managementItems.map(renderItem)}
          </div>
        )}
      </nav>

      <div className="border-t border-white/10 px-6 py-5">
        <p className="truncate text-sm font-medium">
          {isPublic ? 'Public Tracking' : userName || 'MOVEERA'}
        </p>

        <p className="mt-1 text-xs text-slate-400">
          {roleLabel}
        </p>
      </div>
    </aside>
  );
}

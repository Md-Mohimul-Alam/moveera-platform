
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@moveera/shared';

interface AppSidebarProps {
  role?: UserRole;
  userName?: string;
  isPublic?: boolean;
}

const navigation = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Shipments', href: '/shipments' },
      { label: 'China Warehouse', href: '#' },
      { label: 'Tracking', href: '/tracking' },
      { label: 'Customers', href: '#' },
      { label: 'Quotations & Orders', href: '#' },
      { label: 'Domestic Delivery', href: '#' },
    ],
  },
];

export default function AppSidebar({
  role,
  userName,
  isPublic = false,
}: AppSidebarProps) {
  const pathname = usePathname();

  const visibleNavigation = isPublic
    ? [
        {
          title: 'Operations',
          items: [{ label: 'Tracking', href: '/tracking' }],
        },
      ]
    : navigation;

  const managementItems = isPublic
    ? []
    : [
        ...(role === 'ADMIN_OWNER'
          ? [{ label: 'Branches', href: '/branches' }]
          : []),
        ...(role === 'ADMIN_OWNER' || role === 'BRANCH_MANAGER'
          ? [{ label: 'Staff Management', href: '/staff' }]
          : []),
        ...(role === 'ADMIN_OWNER'
          ? [{ label: 'Settings', href: '#' }]
          : []),
      ];

  const roleLabel = isPublic
    ? 'Public Access'
    : role === 'ADMIN_OWNER'
      ? 'Admin / Owner'
      : role === 'BRANCH_MANAGER'
        ? 'Branch Manager'
        : role === 'STAFF'
          ? 'Staff'
          : 'Public Access';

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
        {visibleNavigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              {group.title}
            </p>

            {group.items.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`mt-1 block rounded-lg px-3 py-2.5 text-sm transition ${
                    isActive
                      ? 'bg-blue-600 font-medium text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}

        {managementItems.length > 0 && (
          <div>
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              Management
            </p>

            {managementItems.map((item) => {
              const isActive =
                item.href !== '#' &&
                (pathname === item.href ||
                  pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`mt-1 block rounded-lg px-3 py-2.5 text-sm transition ${
                    isActive
                      ? 'bg-blue-600 font-medium text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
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

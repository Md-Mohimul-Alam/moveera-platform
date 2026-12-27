'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';

interface PageHeaderProps {
  title: string;
  section?: string;
  children?: ReactNode;
  showUser?: boolean;
}

export default function PageHeader({
  title,
  section = 'Workspace',
  children,
  showUser = true,
}: PageHeaderProps) {
  const { user, logout } = useAuth();

  const initials = user?.name
    ?.trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U';

  const roleLabel =
    user?.role === 'ADMIN_OWNER'
      ? 'Admin / Owner'
      : user?.role === 'BRANCH_MANAGER'
        ? 'Branch Manager'
        : user?.role === 'STAFF'
          ? 'Staff'
          : 'Guest';

  return (
    <header className="sticky top-0 z-20 flex min-h-[78px] flex-wrap items-center justify-between gap-4 border-b border-[#e5e9e6] bg-white/95 px-5 py-4 backdrop-blur-xl sm:px-8">
      <div>
        <p className="text-xs text-[#8b9691]">
          {section}
        </p>

        <h1 className="mt-1 text-lg font-bold tracking-tight text-[#26332f]">
          {title}
        </h1>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 sm:gap-5">
        {children}

        {showUser && user && (
          <div className="flex items-center gap-2 border-l border-[#e5e9e6] pl-3 sm:pl-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#edf3ef] text-xs font-bold text-[#173d35]">
              {initials}
            </div>

            <div className="hidden sm:block">
              <p className="text-xs font-semibold text-[#26332f]">
                {user.name}
              </p>

              <p className="text-[10px] text-[#8b9691]">
                {roleLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg border border-[#e5e9e6] px-3 py-2 text-xs font-semibold text-[#26332f] transition hover:bg-[#f7f8fa]"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

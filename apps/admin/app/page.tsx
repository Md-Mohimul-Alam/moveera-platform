
'use client';

import type { ShipmentStatus } from "@moveera/shared";
import { useAuth } from "@/context/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";

const stats = [
  { label: "Total Shipments", value: "1,284", change: "+12.8%", note: "vs. last month", icon: "box", color: "blue" },
  { label: "In Transit", value: "386", change: "+8.2%", note: "vs. last month", icon: "truck", color: "violet" },
  { label: "At China Warehouse", value: "124", change: "+4.6%", note: "vs. last month", icon: "warehouse", color: "amber" },
  { label: "Delivered", value: "742", change: "+18.4%", note: "vs. last month", icon: "check", color: "green" },
];

const shipments: {
  id: string;
  customer: string;
  route: string;
  date: string;
  status: ShipmentStatus;
}[] = [
  { id: "MV-2026-00842", customer: "Rahim Traders", route: "Guangzhou → Dhaka", date: "10 Dec 2026", status: "IN_TRANSIT" },
  { id: "MV-2026-00841", customer: "Urban Lifestyle", route: "Shenzhen → Dhaka", date: "10 Dec 2026", status: "PROCESSING" },
  { id: "MV-2026-00840", customer: "Tech Source BD", route: "Guangzhou → Dhaka", date: "09 Dec 2026", status: "ARRIVED_IN_BANGLADESH" },
  { id: "MV-2026-00839", customer: "Fashion House", route: "Yiwu → Dhaka", date: "09 Dec 2026", status: "DELIVERED" },
  { id: "MV-2026-00838", customer: "Global Imports", route: "Shenzhen → Dhaka", date: "08 Dec 2026", status: "RECEIVED_AT_CHINA_WAREHOUSE" },
];

const activities = [
  { title: "Shipment received at warehouse", detail: "MV-2026-00842 · Guangzhou", time: "10 min ago", color: "blue" },
  { title: "Shipment status updated", detail: "MV-2026-00840 · Arrived in Bangladesh", time: "35 min ago", color: "green" },
  { title: "New customer registered", detail: "Global Imports", time: "1 hour ago", color: "violet" },
  { title: "Delivery completed", detail: "MV-2026-00839 · Dhaka", time: "2 hours ago", color: "amber" },
];

const navigation = [
  {
    section: "OVERVIEW",
    items: [
      { label: "Dashboard", icon: "grid", roles: ["ADMIN_OWNER", "BRANCH_MANAGER", "STAFF"] },
    ],
  },
  {
    section: "OPERATIONS",
    items: [
      { label: "Shipments", icon: "box", count: "24", roles: ["ADMIN_OWNER", "BRANCH_MANAGER", "STAFF"] },
      { label: "China Warehouse", icon: "warehouse", roles: ["ADMIN_OWNER", "BRANCH_MANAGER", "STAFF"] },
      { label: "Tracking", icon: "route", roles: ["ADMIN_OWNER", "BRANCH_MANAGER", "STAFF"] },
      { label: "Customers", icon: "users", roles: ["ADMIN_OWNER", "BRANCH_MANAGER"] },
      { label: "Quotations & Orders", icon: "file", roles: ["ADMIN_OWNER", "BRANCH_MANAGER"] },
      { label: "Domestic Delivery", icon: "truck", roles: ["ADMIN_OWNER", "BRANCH_MANAGER", "STAFF"] },
    ],
  },
  {
    section: "MANAGEMENT",
    items: [
      { label: "Branches", icon: "building", roles: ["ADMIN_OWNER"] },
      { label: "Staff Management", icon: "user", roles: ["ADMIN_OWNER", "BRANCH_MANAGER"] },
      { label: "Settings", icon: "settings", roles: ["ADMIN_OWNER"] },
    ],
  },
];

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5" /><path d="M3 8v9l9 5 9-5V8" /><path d="M12 13v9" /></>,
    truck: <><path d="M3 6h12v12H3z" /><path d="M15 10h4l3 4v4h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="18.5" cy="19" r="1.5" /></>,
    warehouse: <><path d="m3 10 9-7 9 7v11H3z" /><path d="M9 21v-8h6v8" /><path d="M3 10h18" /></>,
    check: <><path d="M20 6 9 17l-5-5" /><circle cx="12" cy="12" r="9" /></>,
    route: <><circle cx="6" cy="18" r="3" /><circle cx="18" cy="6" r="3" /><path d="M8.5 16.5 15.5 8.5" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
    building: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 21V9h6v12M7 7h.01M17 7h.01M7 12h.01M17 12h.01" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      {paths[name] ?? paths.grid}
    </svg>
  );
}

function StatusBadge({ status }: { status: ShipmentStatus }) {
  const styles: Record<string, string> = {
    IN_TRANSIT: "bg-blue-50 text-blue-700",
    PROCESSING: "bg-amber-50 text-amber-700",
    ARRIVED_IN_BANGLADESH: "bg-violet-50 text-violet-700",
    DELIVERED: "bg-emerald-50 text-emerald-700",
    RECEIVED_AT_CHINA_WAREHOUSE: "bg-slate-100 text-slate-700",
  };

  const labels: Record<string, string> = {
    IN_TRANSIT: "In Transit",
    PROCESSING: "Processing",
    ARRIVED_IN_BANGLADESH: "Arrived in BD",
    DELIVERED: "Delivered",
    RECEIVED_AT_CHINA_WAREHOUSE: "At China Warehouse",
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] ?? "bg-slate-100 text-slate-700"}`}>
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {labels[status] ?? status.replaceAll("_", " ")}
    </span>
  );
}

function DashboardContent() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const roleLabels = {
    ADMIN_OWNER: "Admin / Owner",
    BRANCH_MANAGER: "Branch Manager",
    STAFF: "Staff",
  };

  const roleLabel = roleLabels[user.role];

  const visibleNavigation = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.roles.includes(user.role),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[250px] flex-col bg-[#111c35] text-white lg:flex">
        <div className="flex h-[78px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 text-lg font-black">M</div>
          <div>
            <p className="text-lg font-bold tracking-[0.12em]">MOVEERA</p>
            <p className="text-[10px] tracking-[0.2em] text-slate-400">LOGISTICS PLATFORM</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          {visibleNavigation.map((group) => (
            <div key={group.section} className="mb-7">
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.16em] text-slate-500">{group.section}</p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <a
                    key={item.label}
                    href={
                      item.label === "Shipments"
                        ? "/shipments"
                        : item.label === "Branches"
                          ? "/branches"
                          : item.label === "Staff Management"
                            ? "/staff"
                            : item.label === "Dashboard"
                              ? "/"
                              : "#"
                    }
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${item.label === "Dashboard" ? "bg-blue-600 text-white shadow-lg shadow-blue-950/20" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}
                  >
                    <Icon name={item.icon} size={18} />
                    <span className="flex-1">{item.label}</span>
                    {"count" in item && <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px]">{item.count}</span>}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/20 text-sm font-bold text-blue-300">{initials}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{user.name}</p>
              <p className="text-[10px] text-slate-400">{roleLabel}</p>
            </div>
            <Icon name="settings" size={16} />
          </div>
        </div>
      </aside>

      <main className="min-h-screen lg:ml-[250px]">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-xs text-slate-400">Workspace / Overview</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">Dashboard</h1>
          </div>
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400 sm:flex">
              <Icon name="search" size={15} />
              Search anything...
              <span className="ml-5 rounded border bg-white px-1.5 py-0.5 text-[10px]">⌘ K</span>
            </div>
            <button aria-label="Notifications" className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100">
              <Icon name="bell" size={20} />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-red-500" />
            </button>
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3 sm:pl-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9efff] text-xs font-bold text-blue-700">{initials}</div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-slate-800">{user.name}</p>
                <p className="text-[10px] text-slate-400">{roleLabel}</p>
              </div>
              <button onClick={() => void logout()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Logout</button>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">
                {new Date().toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
              <p className="mt-1 text-sm text-slate-500">Here&apos;s what&apos;s happening across your logistics operations.</p>
            </div>

            <a
              href="/shipments"
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
            >
              + Create Shipment
            </a>
          </div>

          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            <strong>Preview data:</strong> The figures and shipment records on this screen are illustrative sample data, not live operational records.
          </div>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.color === "blue" ? "bg-blue-50 text-blue-600" : stat.color === "violet" ? "bg-violet-50 text-violet-600" : stat.color === "amber" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}>
                    <Icon name={stat.icon} size={18} />
                  </span>
                </div>
                <div className="mt-4 flex items-end justify-between gap-2">
                  <p className="text-3xl font-bold tracking-tight text-slate-900">{stat.value}</p>
                  <span className="mb-1 rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">{stat.change}</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">{stat.note}</p>
              </div>
            ))}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Shipment Overview</h3>
                  <p className="mt-1 text-xs text-slate-400">Operational volume across the last 7 days</p>
                </div>
                <button className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-medium text-slate-600">Last 7 days⌄</button>
              </div>
              <div className="mt-7 flex h-[190px] items-end justify-between gap-2 border-b border-slate-100 pb-2">
                {[42, 58, 48, 76, 62, 88, 70].map((height, index) => (
                  <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <div className="flex h-full w-full items-end justify-center gap-1">
                      <div style={{ height: `${height}%` }} className="w-3 rounded-t-sm bg-blue-600 sm:w-5" />
                      <div style={{ height: `${height * 0.58}%` }} className="hidden w-3 rounded-t-sm bg-blue-200 sm:block" />
                    </div>
                    <span className="text-[10px] text-slate-400">{["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"][index]}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-5 text-[10px] text-slate-500">
                <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm bg-blue-600" /> Shipments created</span>
                <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm bg-blue-200" /> Shipments completed</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Shipment Status</h3>
                <p className="mt-1 text-xs text-slate-400">Current distribution by status</p>
              </div>
              <div className="mt-7 flex items-center gap-6">
                <div className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full" style={{ background: "conic-gradient(#2563eb 0% 30%, #8b5cf6 30% 48%, #f59e0b 48% 65%, #10b981 65% 85%, #cbd5e1 85% 100%)" }}>
                  <div className="flex h-[94px] w-[94px] flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-2xl font-bold text-slate-900">1,284</span>
                    <span className="text-[9px] text-slate-400">Total</span>
                  </div>
                </div>
                <div className="flex-1 space-y-3">
                  {[
                    ["In Transit", "386", "bg-blue-600"],
                    ["Processing", "231", "bg-violet-500"],
                    ["Warehouse", "218", "bg-amber-500"],
                    ["Delivered", "320", "bg-emerald-500"],
                    ["Other", "129", "bg-slate-300"],
                  ].map(([label, value, color]) => (
                    <div key={label} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex items-center gap-2 text-slate-500"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</span>
                      <span className="font-semibold text-slate-800">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Shipments</h3>
                  <p className="mt-1 text-xs text-slate-400">Latest shipment activity</p>
                </div>
                <a
                  href="/shipments"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  View all shipments →
                </a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead className="border-y border-slate-100 bg-slate-50/70">
                    <tr className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-3 sm:px-6">Shipment ID</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Route</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shipments.map((shipment) => (
                      <tr key={shipment.id} className="text-xs transition hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-blue-700 sm:px-6">{shipment.id}</td>
                        <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-700">{shipment.customer}</td>
                        <td className="whitespace-nowrap px-4 py-4 text-slate-500">{shipment.route}</td>
                        <td className="whitespace-nowrap px-4 py-4"><StatusBadge status={shipment.status} /></td>
                        <td className="whitespace-nowrap px-4 py-4 text-slate-400">{shipment.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Activity</h3>
                  <p className="mt-1 text-xs text-slate-400">Latest updates from your team</p>
                </div>
                <button aria-label="Activity options" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">···</button>
              </div>
              <div className="mt-6 space-y-6">
                {activities.map((activity) => (
                  <div key={activity.title} className="flex gap-3">
                    <span className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${activity.color === "blue" ? "bg-blue-50 text-blue-600" : activity.color === "green" ? "bg-emerald-50 text-emerald-600" : activity.color === "violet" ? "bg-violet-50 text-violet-600" : "bg-amber-50 text-amber-600"}`}>
                      <Icon name="clock" size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800">{activity.title}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{activity.detail}</p>
                      <p className="mt-1.5 text-[10px] text-slate-400">{activity.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400">
            <span>© 2026 MOVEERA Logistics. All rights reserved.</span>
            <span>Admin Portal · Version 1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}

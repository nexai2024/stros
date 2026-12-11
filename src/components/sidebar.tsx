"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Role = "owner" | "cohost" | "cleaner";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  moduleId?: string;
}

const CORE_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "🏠" },
  { href: "/properties", label: "Properties", icon: "🏡" },
  { href: "/guests", label: "Guests", icon: "👥" },
  { href: "/inquiries", label: "Repeat Requests", icon: "🏡" },
  { href: "/bookings", label: "Bookings", icon: "📆" },
  { href: "/calendar", label: "Calendar", icon: "🗓️" },
  { href: "/tasks", label: "Tasks", icon: "📋" },
];

const MODULE_NAV: NavItem[] = [
  {
    href: "/wifi",
    label: "Wi-Fi Capture",
    icon: "📶",
    moduleId: "wifi-capture",
  },
  { href: "/campaigns", label: "Campaigns", icon: "📣" },
  { href: "/messages", label: "Messages", icon: "✉️" },
  { href: "/gaps", label: "Open Dates", icon: "🪟" },
];

const WORKSPACE_NAV: NavItem[] = [
  { href: "/team", label: "Team", icon: "👤" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

// A cleaner sees only the work: turnover tasks and the calendar.
const CLEANER_PATHS = ["/tasks", "/calendar"];
// Team and settings are owner-only.
const OWNER_PATHS = ["/team", "/settings"];

function canSee(item: NavItem, role: Role) {
  if (role === "owner") return true;
  if (role === "cleaner") return CLEANER_PATHS.includes(item.href);
  // cohost
  return !OWNER_PATHS.includes(item.href);
}

interface PropertyOption {
  id: string;
  name: string;
}

interface Props {
  orgName: string;
  role: string;
  enabledModules: readonly string[];
  properties: PropertyOption[];
}

export function Sidebar({ orgName, role, enabledModules, properties }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const userRole: Role =
    role === "owner" || role === "cleaner" ? role : "cohost";

  const visibleModules = MODULE_NAV.filter(
    (m) =>
      (!m.moduleId || enabledModules.includes(m.moduleId)) &&
      canSee(m, userRole)
  );

  const activeProperty =
    properties.find((p) => pathname.startsWith(`/wifi/${p.id}`))?.id ?? "";

  return (
    <aside className="flex h-screen w-56 flex-col border-r border-zinc-200 bg-white">
      {/* Logo / org name */}
      <div className="flex items-center gap-2 px-4 py-5 border-b border-zinc-100">
        <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center text-white text-xs font-bold">
          S
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-zinc-900 truncate">STR OS</p>
          <p className="text-xs text-zinc-400 truncate">{orgName}</p>
        </div>
      </div>

      {/* Property switcher */}
      {userRole !== "cleaner" && properties.length > 0 && (
        <div className="px-3 pt-3">
          <label
            htmlFor="property-switcher"
            className="block px-1 pb-1 text-xs font-medium text-zinc-400"
          >
            Property
          </label>
          <select
            id="property-switcher"
            value={activeProperty}
            onChange={(e) => {
              if (e.target.value) router.push(`/wifi/${e.target.value}`);
            }}
            className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-0.5">
        {CORE_NAV.filter((item) => canSee(item, userRole)).map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}

        {visibleModules.length > 0 && (
          <>
            <p className="px-3 pt-4 pb-1 text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Modules
            </p>
            {visibleModules.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </>
        )}

        {WORKSPACE_NAV.filter((item) => canSee(item, userRole)).length > 0 && (
          <>
            <p className="px-3 pt-4 pb-1 text-xs font-medium text-zinc-400 uppercase tracking-wider">
              Workspace
            </p>
            {WORKSPACE_NAV.filter((item) => canSee(item, userRole)).map(
              (item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              )
            )}
          </>
        )}
      </nav>

      {/* Logout */}
      <div className="border-t border-zinc-100 p-3">
        <p className="px-3 pb-2 text-xs text-zinc-400 capitalize">{userRole}</p>
        <form method="POST" action="/logout">
          <button
            type="submit"
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 transition-colors"
          >
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = pathname === item.href || pathname.startsWith(item.href + "/");
  return (
    <Link
      href={item.href}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
        active
          ? "bg-blue-50 font-medium text-blue-700"
          : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
      }`}
    >
      <span className="text-base">{item.icon}</span>
      {item.label}
    </Link>
  );
}

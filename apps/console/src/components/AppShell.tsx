import { Building2, LogOut, MapPinned, ScrollText, Truck, Users } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router";

import { useIsPlatformAdmin, useLogout, useMe } from "../lib/auth";
import { ThemeSwitch } from "./ThemeSwitch";
import { cx } from "./ui";

/** Nav is a convenience; every page is also refused by the API (403) without the scope. */
const TENANT_LINKS = [
  { to: "/trips", label: "Trips", Icon: Truck, scope: "trips:read" },
  { to: "/drivers", label: "Drivers", Icon: Users, scope: "drivers:read" },
];
const ADMIN_LINKS = [
  { to: "/admin/tenants", label: "Tenants", Icon: Building2 },
  { to: "/admin/audit", label: "Audit", Icon: ScrollText },
];
const links = (admin: boolean, scopes: string[]) => [...TENANT_LINKS.filter((l) => scopes.includes(l.scope)), ...(admin ? ADMIN_LINKS : [])];

export function AppShell() {
  const me = useMe().data;
  const admin = useIsPlatformAdmin();
  const logout = useLogout();
  const nav = useNavigate();
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-panel/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <span className="flex items-center gap-2 font-bold text-brand">
            <MapPinned className="size-5" />
            Spark
          </span>
          <nav className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {links(admin, me?.scopes ?? []).map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cx("flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium sm:px-3", isActive ? "bg-surface" : "text-muted hover:text-ink")
                }
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm sm:gap-3">
            <ThemeSwitch />
            <span className="hidden text-right leading-tight sm:block">
              <span className="block font-medium">{me?.name}</span>
              <span className="block text-xs text-muted">
                {me?.tenant_name} · {me?.role}
              </span>
            </span>
            <button
              className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => logout.mutate(undefined, { onSettled: () => nav("/login", { replace: true }) })}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        <Outlet />
      </main>
    </div>
  );
}

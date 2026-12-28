import { Building2, CircleUser, Eye, Handshake, LogOut, MapPinned, MessageCircle, Package, ScrollText, Smartphone, Truck, UserCog, Users } from "lucide-react";
import { motion } from "motion/react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { useIsOwner, useIsPlatformAdmin, useLogout, useMe, useView } from "../lib/auth";
import { ThemeSwitch } from "./ThemeSwitch";
import { cx, SPRING } from "./ui";

/** Nav is a convenience; every page is also refused by the API (403) without the scope. */
const TENANT_LINKS = [
  { to: "/trips", label: "Trips", Icon: Truck, scope: "trips:read" },
  { to: "/loads", label: "Loads", Icon: Package, scope: "trips:read" },
  { to: "/drivers", label: "Drivers", Icon: Users, scope: "drivers:read" },
  { to: "/transporters", label: "Transporters", Icon: Handshake, scope: "drivers:read" },
];
const OWNER_LINKS = [{ to: "/team", label: "Team", Icon: UserCog }];
const ADMIN_LINKS = [
  { to: "/admin/tenants", label: "Tenants", Icon: Building2 },
  { to: "/admin/audit", label: "Audit", Icon: ScrollText },
  { to: "/admin/app", label: "App", Icon: Smartphone },
];
const WHATSAPP_LINK = { to: "/whatsapp", label: "WhatsApp", Icon: MessageCircle };
const links = (admin: boolean, owner: boolean, scopes: string[], whatsapp: boolean) => [
  ...TENANT_LINKS.filter((l) => scopes.includes(l.scope)),
  ...(owner ? OWNER_LINKS : []),
  ...(whatsapp ? [WHATSAPP_LINK] : []),
  ...(admin ? ADMIN_LINKS : []),
];

export function AppShell() {
  const me = useMe().data;
  const admin = useIsPlatformAdmin();
  const owner = useIsOwner();
  const logout = useLogout();
  const view = useView();
  const viewing = me?.viewing_tenant_id ?? null;
  const nav = useNavigate();
  /** Keyed by path, so a new page fades in; a list's filters and pages live in the query and do not replay it. */
  const section = useLocation().pathname;
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-panel/75 shadow-[0_1px_0_rgb(16_42_67/0.03),0_8px_24px_-20px_rgb(16_42_67/0.35)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:gap-4">
          <Link to="/trips" className="flex items-center gap-2 font-bold text-brand" aria-label="Spark, home">
            <span className="grid size-8 place-items-center rounded-lg bg-linear-to-br from-teal-500 to-brand-strong text-white shadow-sm shadow-brand/40">
              <MapPinned className="size-4.5" />
            </span>
            <span className="hidden text-lg tracking-tight sm:inline">Spark</span>
          </Link>
          <nav className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {links(admin, owner && viewing === null, me?.scopes ?? [], me?.whatsapp_self ?? false).map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cx(
                    "relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3",
                    isActive ? "text-brand" : "text-muted hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-brand/10" transition={SPRING} />}
                    <Icon className="relative size-4" />
                    <span className="relative hidden sm:inline">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm sm:gap-3">
            <ThemeSwitch />
            <Link to="/account" title="Account" className="flex items-center gap-2 rounded-lg p-2 text-muted transition-colors hover:bg-surface hover:text-ink sm:py-1">
              <CircleUser className="size-4 sm:hidden" aria-hidden />
              <span className="sr-only sm:hidden">Account</span>
              <span className="hidden text-right leading-tight sm:block">
                <span className="block font-medium text-ink">{me?.name}</span>
                <span className="block text-xs text-muted">
                  {me?.tenant_name} · {me?.role}
                </span>
              </span>
            </Link>
            <button
              className="rounded-lg p-2 text-muted transition hover:bg-surface hover:text-ink active:scale-90"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => logout.mutate(undefined, { onSettled: () => nav("/login", { replace: true }) })}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
        {viewing !== null && (
          <div role="status" className="border-t border-amber-500/40 bg-amber-500/15">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
              <Eye className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 basis-48">
                Viewing <strong className="break-words">{me?.viewing_tenant_name}</strong>. You can read, not change.
              </span>
              <button
                className="min-h-9 shrink-0 rounded-lg border border-amber-600/50 px-3 font-semibold transition hover:bg-amber-500/20 disabled:opacity-60"
                disabled={view.isPending}
                onClick={() => view.mutate(null, { onSuccess: () => nav(`/admin/tenants/${viewing}`) })}
              >
                Stop viewing
              </button>
            </div>
          </div>
        )}
      </header>
      <main key={section} className="mx-auto w-full max-w-7xl flex-1 animate-fade px-4 py-5">
        <Outlet />
      </main>
    </div>
  );
}

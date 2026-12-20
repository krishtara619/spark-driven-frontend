import { CircleUser, LogOut, MapPinned, Package, Truck, Users } from "lucide-react";
import { motion } from "motion/react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { ThemeSwitch } from "../../components/ThemeSwitch";
import { cx, SPRING } from "../../components/ui";
import { TRANSPORTER_HOME, TRANSPORTER_LOGIN, useTransporterLogout, useTransporterMe } from "../../lib/transporterAuth";
import { transporterTrips, TripSourceContext } from "../../lib/tripSource";

const LINKS = [
  { to: TRANSPORTER_HOME, label: "Drivers", Icon: Users },
  { to: "/transporter/loads", label: "Loads", Icon: Package },
  { to: transporterTrips.home, label: "Trips", Icon: Truck },
];

/** The transporter's own console: only his drivers and their trips. The API enforces it; this only draws it. */
export function TransporterShell() {
  const me = useTransporterMe().data;
  const logout = useTransporterLogout();
  const nav = useNavigate();
  const section = useLocation().pathname;
  return (
    <TripSourceContext.Provider value={transporterTrips}>
      <div className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 border-b border-line bg-panel/80 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:gap-4">
            <Link to={TRANSPORTER_HOME} className="flex items-center gap-2 font-bold text-brand" aria-label="Spark, home">
              <span className="grid size-8 place-items-center rounded-lg bg-linear-to-br from-teal-500 to-brand-strong text-white shadow-sm shadow-brand/40">
                <MapPinned className="size-4.5" />
              </span>
              <span className="hidden tracking-tight sm:inline">Spark</span>
            </Link>
            <nav className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
              {LINKS.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  title={label}
                  className={({ isActive }) =>
                    cx(
                      "relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3",
                      isActive ? "text-brand" : "text-muted hover:text-ink",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <motion.span layoutId="transporter-nav-pill" className="absolute inset-0 rounded-lg bg-brand/10" transition={SPRING} />}
                      <Icon className="relative size-4" />
                      <span className="relative hidden sm:inline">{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2 text-sm sm:gap-3">
              <ThemeSwitch />
              <Link to="/transporter/account" title="Account" className="flex items-center gap-2 rounded-lg p-2 text-muted transition-colors hover:bg-surface hover:text-ink sm:py-1">
                <CircleUser className="size-4 sm:hidden" aria-hidden />
                <span className="sr-only sm:hidden">Account</span>
                <span className="hidden text-right leading-tight sm:block">
                  <span className="block font-medium text-ink">{me?.name}</span>
                  <span className="block text-xs text-muted">{me?.company} · transporter</span>
                </span>
              </Link>
              <button
                className="rounded-lg p-2 text-muted transition hover:bg-surface hover:text-ink active:scale-90"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => logout.mutate(undefined, { onSettled: () => nav(TRANSPORTER_LOGIN, { replace: true }) })}
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </header>
        <main key={section} className="mx-auto w-full max-w-7xl flex-1 animate-fade px-4 py-5">
          <Outlet />
        </main>
      </div>
    </TripSourceContext.Provider>
  );
}

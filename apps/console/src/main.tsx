import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./index.css";

import { startTheme } from "@spark/theme";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { lazy, type ReactNode, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";

import { AppShell } from "./components/AppShell";
import { RouteError } from "./components/RouteError";
import { SkeletonRows } from "./components/ui";
import { isStatus } from "./lib/api";
import { RequireAuth, RequireOwner, RequirePlatformAdmin, RequireScope } from "./lib/auth";
import { watchForNewBuild } from "./lib/staleBuild";
import { RequireTransporter, TRANSPORTER_HOME, TRANSPORTER_LOGIN } from "./lib/transporterAuth";
import { Account } from "./pages/Account";
import { DriverDetail } from "./pages/drivers/DriverDetail";
import { Drivers } from "./pages/drivers/Drivers";
import { LoadDetail } from "./pages/loads/LoadDetail";
import { LoadNew } from "./pages/loads/LoadNew";
import { Loads } from "./pages/loads/Loads";
import { Login } from "./pages/Login";
import { Share } from "./pages/Share";
import { Team } from "./pages/Team";
import { TransporterAccount } from "./pages/transporter/TransporterAccount";
import { TransporterDrivers } from "./pages/transporter/TransporterDrivers";
import { TransporterLoad } from "./pages/transporter/TransporterLoad";
import { TransporterLoads } from "./pages/transporter/TransporterLoads";
import { TransporterShell } from "./pages/transporter/TransporterShell";
import { Transporters } from "./pages/Transporters";
import { TripDetail } from "./pages/TripDetail";
import { TripNew } from "./pages/TripNew";
import { Trips } from "./pages/Trips";
import { WhatsApp } from "./pages/WhatsApp";

const AdminTenants = lazy(() => import("./pages/admin/AdminTenants").then((m) => ({ default: m.AdminTenants })));
const AdminTenant = lazy(() => import("./pages/admin/AdminTenant").then((m) => ({ default: m.AdminTenant })));
const AdminApp = lazy(() => import("./pages/admin/AdminApp").then((m) => ({ default: m.AdminApp })));
const AdminAudit = lazy(() => import("./pages/admin/AdminAudit").then((m) => ({ default: m.AdminAudit })));
const Nearby = lazy(() => import("./pages/drivers/Nearby"));
const TransportersNearby = lazy(() => import("./pages/TransportersNearby"));

const can = (scope: string, page: ReactNode) => <RequireScope scope={scope}>{page}</RequireScope>;
const admin = (page: ReactNode) => (
  <RequirePlatformAdmin>
    <Suspense fallback={<SkeletonRows />}>{page}</Suspense>
  </RequirePlatformAdmin>
);

/** A 401 anywhere means the session ended (logout elsewhere, deactivation, expiry): forget everything and sign in again. */
const onError = (e: unknown) => {
  if (isStatus(e, 401) && location.pathname !== "/login") {
    queryClient.clear();
    const login = location.pathname.startsWith("/transporter/") ? TRANSPORTER_LOGIN : "/login";
    router.navigate(login, { replace: true, state: { from: location.pathname + location.search } });
  }
};

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: { queries: { staleTime: 10_000, refetchOnWindowFocus: true, retry: (n, e) => !isStatus(e, 401) && !isStatus(e, 404) && n < 2 } },
});

startTheme();
watchForNewBuild();

const router = createBrowserRouter([
  { path: "/login", element: <Login />, errorElement: <RouteError /> },
  { path: "/share", element: <Share />, errorElement: <RouteError /> },
  {
    path: "/transporter",
    errorElement: <RouteError />,
    element: (
      <RequireTransporter>
        <TransporterShell />
      </RequireTransporter>
    ),
    children: [
      { index: true, element: <Navigate to={TRANSPORTER_HOME} replace /> },
      { path: "drivers", element: <TransporterDrivers /> },
      { path: "loads", element: <TransporterLoads /> },
      { path: "loads/:id", element: <TransporterLoad /> },
      { path: "trips", element: <Trips /> },
      { path: "trips/:id", element: <TripDetail /> },
      { path: "account", element: <TransporterAccount /> },
      { path: "*", element: <Navigate to={TRANSPORTER_HOME} replace /> },
    ],
  },
  {
    errorElement: <RouteError />,
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/trips" replace /> },
      { path: "/loads", element: can("trips:read", <Loads />) },
      { path: "/loads/new", element: can("trips:write", <LoadNew />) },
      { path: "/loads/:id", element: can("trips:read", <LoadDetail />) },
      { path: "/trips", element: can("trips:read", <Trips />) },
      { path: "/trips/new", element: can("trips:write", <TripNew />) },
      { path: "/trips/:id", element: can("trips:read", <TripDetail />) },
      { path: "/drivers", element: can("drivers:read", <Drivers />) },
      {
        path: "/drivers/nearby",
        element: can(
          "drivers:read",
          <Suspense fallback={<SkeletonRows />}>
            <Nearby />
          </Suspense>,
        ),
      },
      { path: "/drivers/:id", element: can("drivers:read", <DriverDetail />) },
      { path: "/transporters", element: can("drivers:read", <Transporters />) },
      {
        path: "/transporters/nearby",
        element: can(
          "drivers:read",
          <Suspense fallback={<SkeletonRows />}>
            <TransportersNearby />
          </Suspense>,
        ),
      },
      {
        path: "/team",
        element: (
          <RequireOwner>
            <Team />
          </RequireOwner>
        ),
      },
      { path: "/whatsapp", element: <WhatsApp /> },
      { path: "/account", element: <Account /> },
      { path: "/admin", element: <Navigate to="/admin/tenants" replace /> },
      { path: "/admin/tenants", element: admin(<AdminTenants />) },
      { path: "/admin/tenants/:id", element: admin(<AdminTenant />) },
      { path: "/admin/audit", element: admin(<AdminAudit />) },
      { path: "/admin/app", element: admin(<AdminApp />) },
      { path: "*", element: <Navigate to="/trips" replace /> },
    ],
  },
]);

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MotionConfig>
  </StrictMode>,
);

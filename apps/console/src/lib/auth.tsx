import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { Splash } from "../components/ui";
import { api, isStatus, type Me, unwrap } from "./api";

const ME = ["me"] as const;

export function useMe() {
  return useQuery({
    queryKey: ME,
    queryFn: () => unwrap(api.GET("/api/v1/console/me")),
    retry: (n, e) => !isStatus(e, 401) && n < 2,
    staleTime: 5 * 60_000,
  });
}

export function useCan(scope: string): boolean {
  return useMe().data?.scopes.includes(scope) ?? false;
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => unwrap(api.POST("/api/v1/console/login", { body })),
    onSuccess: (me: Me) => qc.setQueryData(ME, me),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/console/logout")),
    onSettled: () => qc.clear(),
  });
}

/** The main owner opens another company's data to read; null goes back. Nothing cached of the company left behind stays. */
export function useView() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tenant_id: number | null) => unwrap(api.PUT("/api/v1/console/view", { body: { tenant_id } })),
    onSuccess: (me: Me) => {
      qc.setQueryData(ME, me);
      qc.removeQueries({ type: "inactive" });
      void qc.resetQueries({ predicate: (q) => q.queryKey[0] !== ME[0] });
    },
  });
}

export const useIsPlatformAdmin = () => useMe().data?.is_platform_admin ?? false;
export const useIsOwner = () => useMe().data?.role === "owner";

/** UI guard only; the team routes are also refused by the API (403) for anyone but an owner. */
export function RequireOwner({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return null;
  return me.data?.role === "owner" ? children : <Navigate to="/trips" replace />;
}

/** UI guard only; the API refuses the same call (403). A page the role cannot use sends him to one he can. */
export function RequireScope({ scope, children }: { scope: string; children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return null;
  const scopes = me.data?.scopes ?? [];
  if (scopes.includes(scope)) return children;
  return <Navigate to={scope !== "trips:read" && scopes.includes("trips:read") ? "/trips" : "/account"} replace />;
}

/** UI guard only; every admin route is also refused by the API (403) for anyone else. */
export function RequirePlatformAdmin({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return null;
  return me.data?.is_platform_admin ? children : <Navigate to="/trips" replace />;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe();
  const where = useLocation();
  if (me.isPending) return <Splash />;
  if (me.isError) return <Navigate to="/login" replace state={{ from: where.pathname + where.search }} />;
  return children;
}

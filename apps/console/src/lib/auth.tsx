import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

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

export const useIsPlatformAdmin = () => useMe().data?.is_platform_admin ?? false;

/** UI guard only; every admin route is also refused by the API (403) for anyone else. */
export function RequirePlatformAdmin({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return null;
  return me.data?.is_platform_admin ? children : <Navigate to="/trips" replace />;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe();
  const where = useLocation();
  if (me.isPending) return <div className="p-6 text-muted">Loading…</div>;
  if (me.isError) return <Navigate to="/login" replace state={{ from: where.pathname + where.search }} />;
  return children;
}

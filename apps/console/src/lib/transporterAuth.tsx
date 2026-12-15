import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { Splash } from "../components/ui";
import { api, isStatus, type TransporterMe, unwrap } from "./api";

const ME = ["transporter", "me"] as const;
export const TRANSPORTER_HOME = "/transporter/drivers";
export const TRANSPORTER_LOGIN = "/login?as=transporter";

export function useTransporterMe() {
  return useQuery({
    queryKey: ME,
    queryFn: () => unwrap(api.GET("/api/v1/transporter/me")),
    retry: (n, e) => !isStatus(e, 401) && n < 2,
    staleTime: 5 * 60_000,
  });
}

type Proof = { number: string; company?: string } & ({ password: string } | { otp: string });

/** One sign-in for both proofs: a password, or the code sent to the number. The browser gets a cookie. */
export function useTransporterLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Proof) =>
      "otp" in p
        ? unwrap(api.POST("/api/v1/transporter/otp/verify", { body: { ...p, mode: "cookie" } }))
        : unwrap(api.POST("/api/v1/transporter/login", { body: { ...p, mode: "cookie" } })),
    onSuccess: (out: { transporter: TransporterMe }) => qc.setQueryData(ME, out.transporter),
  });
}

export function useSendCode() {
  return useMutation({ mutationFn: (number: string) => unwrap(api.POST("/api/v1/transporter/otp/start", { body: { number } })) });
}

export function useTransporterLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/transporter/logout")),
    onSettled: () => qc.clear(),
  });
}

/** UI guard only; every /transporter API route answers 401 without a transporter session. */
export function RequireTransporter({ children }: { children: ReactNode }) {
  const me = useTransporterMe();
  const where = useLocation();
  if (me.isPending) return <Splash />;
  if (me.isError) return <Navigate to={TRANSPORTER_LOGIN} replace state={{ from: where.pathname + where.search }} />;
  return children;
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import { Button, cx, ErrorNote, SkeletonLines } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { type TemplateKind, templateError, templateState } from "../../lib/whatsapp";

const LABEL: Record<TemplateKind, string> = { otp: "Login code", link: "Driver link" };

/** The main owner's calls for a company, or the signed-in owner's calls for his own (HLD §29). */
function calls(tenantId?: number) {
  if (tenantId == null) {
    return {
      key: ["whatsapp", "own", "templates"],
      read: () => unwrap(api.GET("/api/v1/console/whatsapp/templates")),
      create: (kind: TemplateKind) => unwrap(api.POST("/api/v1/console/whatsapp/templates/{kind}", { params: { path: { kind } } })),
    };
  }
  return {
    key: ["admin", "tenant", tenantId, "whatsapp", "templates"],
    read: () => unwrap(api.GET("/api/v1/tenants/{tenant_id}/whatsapp/templates", { params: { path: { tenant_id: tenantId } } })),
    create: (kind: TemplateKind) => unwrap(api.POST("/api/v1/tenants/{tenant_id}/whatsapp/templates/{kind}", { params: { path: { tenant_id: tenantId, kind } } })),
  };
}

/** What Meta says about the two templates of the saved sender, and a button to send a missing one for review. */
export function WhatsAppTemplates({ tenantId, hasAccount }: { tenantId?: number; hasAccount: boolean }) {
  const qc = useQueryClient();
  const { key, read, create } = calls(tenantId);
  const list = useQuery({ queryKey: key, queryFn: read, enabled: hasAccount, retry: false, staleTime: 30_000 });
  const make = useMutation({ mutationFn: create, onSettled: () => qc.invalidateQueries({ queryKey: key }) });

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Templates in Meta</h3>
        {hasAccount && (
          <Button tone="ghost" disabled={list.isFetching} onClick={() => list.refetch()}>
            <RefreshCw className={cx("size-4", list.isFetching && "animate-spin")} />
            Check status
          </Button>
        )}
      </div>
      {!hasAccount && <p className="text-sm text-muted">Save the WhatsApp Business Account ID above to see whether Meta has approved the templates, and to create them from here.</p>}
      {hasAccount && list.isPending && <SkeletonLines lines={2} />}
      {list.data && (
        <ul className="space-y-2">
          {list.data.templates.map((t) => {
            const state = templateState(t.status, t.reason);
            return (
              <li key={t.kind} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{LABEL[t.kind]}</p>
                  <p className="truncate font-mono text-xs text-muted">
                    {t.name} · {t.language}
                  </p>
                  {state.hint && <p className="mt-1 text-xs text-muted">{state.hint}</p>}
                </div>
                <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-semibold", state.tone === "good" && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", state.tone === "wait" && "bg-amber-500/15 text-amber-800 dark:text-amber-300", state.tone === "bad" && "bg-red-500/15 text-red-700 dark:text-red-300", state.tone === "none" && "bg-surface text-muted")}>
                  {state.label}
                </span>
                {t.status === "missing" && (
                  <Button disabled={make.isPending} onClick={() => make.mutate(t.kind)}>
                    {make.isPending && make.variables === t.kind ? "Sending…" : "Create in Meta"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3">
        <ErrorNote error={templateError(make.error) ?? templateError(list.error)} />
      </div>
    </div>
  );
}

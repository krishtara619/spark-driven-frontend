import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";

import { Card, cx, ErrorNote, Input, Pager, Select } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { dateTime } from "../../lib/format";

const PAGE_SIZE = 50;
const ACTIONS = ["", "tenant.", "api_key.", "console_user."];

export function AdminAudit() {
  const [params, setParams] = useSearchParams();
  const tenantId = params.get("tenant_id") ? Number(params.get("tenant_id")) : undefined;
  const action = params.get("action") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  const rows = useQuery({
    queryKey: ["admin", "audit", { tenantId, action, page }],
    queryFn: () => unwrap(api.GET("/api/v1/audit", { params: { query: { tenant_id: tenantId, action: action || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="stagger space-y-4">
      <h1 className="text-xl font-bold">Audit log</h1>
      <Card>
        <div className="grid gap-3 sm:grid-cols-[10rem_14rem]">
          <Input type="number" min={1} placeholder="Tenant #" value={tenantId ?? ""} onChange={(e) => set("tenant_id", e.target.value)} aria-label="Tenant id" />
          <Select value={action} onChange={(e) => set("action", e.target.value)} aria-label="Action">
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a ? a.slice(0, -1).replace("_", " ") : "All actions"}
              </option>
            ))}
          </Select>
        </div>
        <div className="mt-4 overflow-x-auto">
          <ErrorNote error={rows.error} />
          <table className={cx("w-full min-w-2xl text-sm", rows.isPlaceholderData && "opacity-60")}>
            <thead className="text-left text-xs text-muted uppercase">
              <tr className="border-b border-line">
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">Who</th>
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">Tenant</th>
                <th className="py-2 pr-3 font-medium">Detail</th>
                <th className="py-2 font-medium">IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.data?.items.map((r) => (
                <tr key={r.id} className="border-b border-line align-top last:border-0">
                  <td className="py-2 pr-3 whitespace-nowrap">{dateTime(r.created_at)}</td>
                  <td className="py-2 pr-3">{r.actor}</td>
                  <td className="py-2 pr-3 font-medium">{r.action}</td>
                  <td className="py-2 pr-3">{r.tenant_id ? <Link className="text-brand hover:underline" to={`/admin/tenants/${r.tenant_id}`}>#{r.tenant_id}</Link> : "–"}</td>
                  <td className="py-2 pr-3 font-mono text-xs break-all text-muted">{r.detail ? JSON.stringify(r.detail) : r.target ?? ""}</td>
                  <td className="py-2 text-xs text-muted">{r.ip ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.data?.items.length === 0 && <p className="py-8 text-center text-sm text-muted">Nothing recorded.</p>}
        </div>
        {rows.data && <Pager page={page} pageSize={PAGE_SIZE} total={rows.data.total} onPage={(p) => set("page", String(p))} />}
      </Card>
    </div>
  );
}

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Button, Card, cx, EmptyState, ErrorNote, Input, Pager, rowIn, Segmented, SkeletonRows } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { useCan } from "../../lib/auth";
import { dateTime } from "../../lib/format";
import { useListParams } from "../../lib/listParams";
import { rateText, timeLeft } from "../../lib/loads";
import { cargo, LoadBadge, RouteLine } from "./LoadBits";

const PAGE_SIZE = 25;
const STATUSES = [
  { value: "open", label: "Open" },
  { value: "confirmed", label: "Confirmed" },
  { value: "done", label: "Done" },
  { value: "all", label: "All" },
];

export function Loads() {
  const { get, page, set } = useListParams();
  const status = get("status", "open");
  const q = get("q");
  const [text, setText] = useState(q);
  const canWrite = useCan("trips:write");

  useEffect(() => {
    const id = setTimeout(() => text.trim() !== q && set({ q: text.trim() }), 300);
    return () => clearTimeout(id);
  });

  const loads = useQuery({
    queryKey: ["loads", { status, q, page }],
    queryFn: () => unwrap(api.GET("/api/v1/loads", { params: { query: { status: status === "all" ? undefined : status, q: q || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const rows = loads.data?.items ?? [];
  const add = canWrite && (
    <Link to="/loads/new">
      <Button>
        <Plus className="size-4" />
        New load
      </Button>
    </Link>
  );

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-bold">Loads</h1>
        {add}
      </div>
      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" maxLength={60} placeholder="Place, pincode, material or reference" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search loads" />
          </div>
          <Segmented label="Status" size="sm" value={status} options={STATUSES} onChange={(v) => set({ status: v === "open" ? "" : v })} />
        </div>
        <div className="mt-4">
          <ErrorNote error={loads.error} />
          {loads.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            q || status !== "open" ? (
              <EmptyState animation="radar" title="No loads match" hint="Try another search or status." />
            ) : (
              <EmptyState animation="truck" title="No open loads" hint="Create a load, ask your transporters for a rate, and confirm the one you like. The trip opens by itself.">
                {add}
              </EmptyState>
            )
          ) : (
            <ul className={cx("divide-y divide-line", loads.isPlaceholderData && "opacity-60")}>
              {rows.map((l, i) => (
                <li key={l.id} style={rowIn(i)} className="row-in">
                  <Link to={`/loads/${l.id}`} className="flex items-start gap-3 rounded-lg px-1 py-3 transition-colors hover:bg-surface">
                    <span className="min-w-0 flex-1">
                      <RouteLine from={l.origin} to={l.destination} className="font-semibold" />
                      <span className="block text-xs text-muted">
                        {cargo(l)} · loading {dateTime(l.loading_at)}
                        {l.external_ref && ` · ${l.external_ref}`}
                      </span>
                      {l.status === "open" && <span className="block text-xs text-muted">{timeLeft(l.quote_by)} to give a rate</span>}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-right">
                      <LoadBadge state={l.status}>{l.status}</LoadBadge>
                      <span className="text-sm font-semibold tabular-nums">{l.lowest != null ? rateText(l.lowest, l.basis) : "No rate yet"}</span>
                      <span className="text-xs text-muted">
                        {l.rates} of {l.asked} answered with a rate
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {loads.data && <Pager page={page} pageSize={PAGE_SIZE} total={loads.data.total} onPage={(p) => set({ page: p })} />}
        </div>
      </Card>
    </div>
  );
}

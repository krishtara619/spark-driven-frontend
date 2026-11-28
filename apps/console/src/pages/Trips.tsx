import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button, Card, cx, ErrorNote, Input, LiveDot, Pager, StatusBadge } from "../components/ui";
import { api, unwrap } from "../lib/api";
import { useCan } from "../lib/auth";
import { dateTime, timeAgo, tripLive } from "../lib/format";

const PAGE_SIZE = 25;
const STATUSES = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];

/** List state lives in the URL, so a filtered view can be bookmarked, shared and survives Back. */
export function Trips() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "open";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const [text, setText] = useState(q);
  const canWrite = useCan("trips:write");
  const nav = useNavigate();

  const set = (next: Record<string, string | number>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === "" || v === 1) merged.delete(k);
      else merged.set(k, String(v));
    }
    if (!("page" in next)) merged.delete("page");
    setParams(merged, { replace: true });
  };

  useEffect(() => {
    const id = setTimeout(() => text !== q && set({ q: text.trim() }), 300);
    return () => clearTimeout(id);
  });

  const trips = useQuery({
    queryKey: ["trips", { status, q, page }],
    queryFn: () =>
      unwrap(api.GET("/api/v1/trips", { params: { query: { status: status === "all" ? undefined : status, q: q || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const rows = trips.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-bold">Trips</h1>
        {canWrite && (
          <Link to="/trips/new">
            <Button>
              <Plus className="size-4" />
              New trip
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="Vehicle, truck or reference" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search trips" />
          </div>
          <div className="flex rounded-lg border border-line p-0.5" role="tablist" aria-label="Status">
            {STATUSES.map((s) => (
              <button
                key={s.label}
                role="tab"
                aria-selected={status === s.value}
                onClick={() => set({ status: s.value === "open" ? "" : s.value })}
                className={cx("rounded-md px-3 py-1.5 text-sm font-medium", status === s.value ? "bg-surface" : "text-muted")}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <ErrorNote error={trips.error} />
          {trips.isPending ? (
            <p className="py-8 text-center text-sm text-muted">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No trips match.</p>
          ) : (
            <>
              <table className="hidden w-full text-sm md:table">
                <thead className="text-left text-xs text-muted uppercase">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-3 font-medium">Vehicle</th>
                    <th className="py-2 pr-3 font-medium">Truck / ref</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium">Last seen</th>
                    <th className="py-2 font-medium">Opened</th>
                  </tr>
                </thead>
                <tbody className={cx(trips.isPlaceholderData && "opacity-60")}>
                  {rows.map((t) => (
                    <tr key={t.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-surface" onClick={() => nav(`/trips/${t.id}`)}>
                      <td className="py-2.5 pr-3 font-semibold">
                        <span className="flex items-center gap-2">
                          <LiveDot live={tripLive(t)} />
                          <Link to={`/trips/${t.id}`} onClick={(e) => e.stopPropagation()}>{t.vehicle_no}</Link>
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-muted">{[t.truck_ref, t.external_ref].filter(Boolean).join(" · ")}</td>
                      <td className="py-2.5 pr-3"><StatusBadge status={t.status} /></td>
                      <td className="py-2.5 pr-3">{timeAgo(t.last_seen_at)}</td>
                      <td className="py-2.5 text-muted">{dateTime(t.opened_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <ul className={cx("divide-y divide-line md:hidden", trips.isPlaceholderData && "opacity-60")}>
                {rows.map((t) => (
                  <li key={t.id}>
                    <Link to={`/trips/${t.id}`} className="flex items-center gap-3 py-3">
                      <LiveDot live={tripLive(t)} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{t.vehicle_no}</span>
                        <span className="block truncate text-xs text-muted">
                          {t.truck_ref} · seen {timeAgo(t.last_seen_at)}
                        </span>
                      </span>
                      <StatusBadge status={t.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {trips.data && <Pager page={page} pageSize={PAGE_SIZE} total={trips.data.total} onPage={(p) => set({ page: p })} />}
        </div>
      </Card>
    </div>
  );
}

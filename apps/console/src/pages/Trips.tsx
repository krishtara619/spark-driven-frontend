import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button, Card, cx, EmptyState, ErrorNote, Input, LiveDot, Pager, rowIn, Segmented, SkeletonRows, StatusBadge } from "../components/ui";
import { dateTime, timeAgo, tripLive } from "../lib/format";
import { useTripSource } from "../lib/tripSource";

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
  const src = useTripSource();
  const canWrite = src.useCanWrite();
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
    queryKey: [`${src.key}s`, { status, q, page }],
    queryFn: () => src.list({ status: status === "all" ? undefined : status, q: q || undefined, page, page_size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const rows = trips.data?.items ?? [];

  return (
    <div className="stagger space-y-4">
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
          <Segmented label="Status" value={status} options={STATUSES} onChange={(v) => set({ status: v === "open" ? "" : v })} />
        </div>

        <div className="mt-4">
          <ErrorNote error={trips.error} />
          {trips.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            q || status !== "open" ? (
              <EmptyState animation="radar" title="No trips match" hint="Try another search or status." />
            ) : (
              <EmptyState animation="truck" title="No open trips" hint={canWrite ? "Open a trip and send the driver the link. The truck shows up here as soon as it shares its location." : "A trip shows up here when one is opened for a driver you can see."}>
                {canWrite && (
                  <Link to="/trips/new">
                    <Button>
                      <Plus className="size-4" />
                      New trip
                    </Button>
                  </Link>
                )}
              </EmptyState>
            )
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
                  {rows.map((t, i) => (
                    <tr key={t.id} style={rowIn(i)} className="row-in cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-surface" onClick={() => nav(`${src.home}/${t.id}`)}>
                      <td className="py-2.5 pr-3 font-semibold">
                        <span className="flex items-center gap-2">
                          <LiveDot live={tripLive(t)} />
                          <Link to={`${src.home}/${t.id}`} onClick={(e) => e.stopPropagation()}>{t.vehicle_no}</Link>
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
                {rows.map((t, i) => (
                  <li key={t.id} style={rowIn(i)} className="row-in">
                    <Link to={`${src.home}/${t.id}`} className="flex items-center gap-3 py-3 transition-colors active:bg-surface">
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

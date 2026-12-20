import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { Card, cx, EmptyState, ErrorNote, Pager, rowIn, Segmented, SkeletonRows } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { km } from "../../lib/drivers";
import { dateTime } from "../../lib/format";
import { useListParams } from "../../lib/listParams";
import { needsTruck, rateText, timeLeft } from "../../lib/loads";
import { cargo, LoadBadge, RouteLine } from "../loads/LoadBits";

const PAGE_SIZE = 20;
const SHOW = [
  { value: "live", label: "For me" },
  { value: "open", label: "Open" },
  { value: "won", label: "Confirmed" },
  { value: "past", label: "Past" },
];
const EMPTY: Record<string, [string, string]> = {
  live: ["No load is waiting for your rate", "When the company asks you for a rate, it shows up here and on your phone."],
  open: ["No open load now", "Loads the company opens to all its transporters show up here."],
  won: ["Nothing confirmed yet", "Loads confirmed for you show up here."],
  past: ["Nothing here yet", ""],
};

export function TransporterLoads() {
  const { get, page, set } = useListParams();
  const show = get("show", "live");
  const loads = useQuery({
    queryKey: ["own-loads", { show, page }],
    queryFn: () => unwrap(api.GET("/api/v1/transporter/loads", { params: { query: { show, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const rows = loads.data?.items ?? [];
  const [title, hint] = EMPTY[show] ?? ["Nothing here", ""];
  return (
    <div className="stagger space-y-4">
      <h1 className="text-xl font-bold">Loads</h1>
      <Card>
        <div className="flex">
          <Segmented label="Show" size="sm" value={show} options={SHOW} onChange={(v) => set({ show: v === "live" ? "" : v })} />
        </div>
        <div className="mt-4">
          <ErrorNote error={loads.error} />
          {loads.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            <EmptyState animation="truck" title={title} hint={hint} />
          ) : (
            <ul className={cx("divide-y divide-line", loads.isPlaceholderData && "opacity-60")}>
              {rows.map((l, i) => (
                <li key={l.id} style={rowIn(i)} className="row-in">
                  <Link to={`/transporter/loads/${l.id}`} className="flex items-start gap-3 rounded-lg px-1 py-3 transition-colors hover:bg-surface">
                    <span className="min-w-0 flex-1">
                      <RouteLine from={l.origin} to={l.destination} className="font-semibold" />
                      <span className="block text-xs text-muted">
                        {cargo(l)} · about {km(l.distance_km)} · loading {dateTime(l.loading_at)}
                      </span>
                      <span className="block text-xs text-muted">
                        {l.truck_km != null && `Your nearest truck is ${km(l.truck_km)} away`}
                        {l.truck_km != null && l.can_quote && " · "}
                        {l.can_quote && timeLeft(l.quote_by)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-right">
                      <LoadBadge state={needsTruck(l) ? "asked" : l.state}>{needsTruck(l) ? "Name the driver" : undefined}</LoadBadge>
                      {l.mine && <span className="text-sm font-semibold tabular-nums">{rateText(l.mine.rate, l.basis)}</span>}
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

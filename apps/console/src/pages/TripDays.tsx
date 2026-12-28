import { ChevronDown, MapPinned } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Card, cx, Pager } from "../components/ui";
import type { PathPoint } from "../lib/api";
import { dayPings, type TripDay, tripDays } from "../lib/days";
import { km } from "../lib/progress";

const PAGE = 20;
const dayDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
const pingRange = (d: TripDay) =>
  d.firstPing === d.lastPing
    ? `Ping ${d.firstPing}`
    : `Ping ${d.firstPing} – ${d.lastPing}`;

/** The trip one calendar day at a time, worked out from the fixes the map already holds (HLD §35). */
export function TripDays({
  path,
  capped,
  shown,
  onShow,
}: {
  path: PathPoint[];
  capped: boolean;
  shown: string | null;
  onShow: (date: string | null) => void;
}) {
  const days = useMemo(() => tripDays(path), [path]);
  const [open, setOpen] = useState<string | null>(null);
  if (days.length === 0) return null;
  return (
    <Card
      title={`Day by day (${days.length})`}
      actions={
        shown && (
          <Button tone="ghost" onClick={() => onShow(null)}>
            Whole trip
          </Button>
        )
      }
    >
      <ul className="divide-y divide-line">
        {days.map((d) => (
          <li key={d.date}>
            <button
              type="button"
              aria-expanded={open === d.date}
              onClick={() => setOpen(open === d.date ? null : d.date)}
              className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3 text-left text-sm"
            >
              <ChevronDown
                className={cx(
                  "size-4 shrink-0 text-muted transition-transform",
                  open === d.date && "rotate-180",
                )}
              />
              <span className="font-semibold">Day {d.day}</span>
              <span className="text-muted">{dayDate(d.date)}</span>
              {shown === d.date && (
                <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
                  on map
                </span>
              )}
              <span className="ml-auto tabular-nums">
                Distance covered: {km(d.km)}
              </span>
              <span className="w-full pl-7 text-xs text-muted sm:w-auto sm:pl-0">
                {pingRange(d)} · {clock(d.firstAt)} to {clock(d.lastAt)}
              </span>
            </button>
            {open === d.date && (
              <DayPings day={d} shown={shown === d.date} onShow={onShow} />
            )}
          </li>
        ))}
      </ul>
      {capped && (
        <p className="pt-2 text-xs text-muted">
          Only the first {path.length} fixes of this trip are counted here.
        </p>
      )}
    </Card>
  );
}

function DayPings({
  day,
  shown,
  onShow,
}: {
  day: TripDay;
  shown: boolean;
  onShow: (date: string | null) => void;
}) {
  const [page, setPage] = useState(1);
  const rows = dayPings(day, page, PAGE);
  return (
    <div className="pb-3 pl-0 sm:pl-7">
      <Button tone="ghost" onClick={() => onShow(shown ? null : day.date)}>
        <MapPinned className="size-4" />
        {shown ? "Show whole trip on map" : "Show this day on map"}
      </Button>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-md text-sm">
          <thead className="text-left text-xs text-muted uppercase">
            <tr className="border-b border-line">
              <th className="py-2 pr-3 font-medium">Ping</th>
              <th className="py-2 pr-3 font-medium">Time</th>
              <th className="py-2 pr-3 font-medium">Source</th>
              <th className="py-2 font-medium">Lat, lon</th>
            </tr>
          </thead>
          <tbody>
            {rows.items.map((p) => (
              <tr key={p.n} className="border-b border-line last:border-0">
                <td className="py-2 pr-3 whitespace-nowrap tabular-nums">
                  Ping {p.n}
                </td>
                <td className="py-2 pr-3 whitespace-nowrap">{clock(p.at)}</td>
                <td className="py-2 pr-3 capitalize">{p.source}</td>
                <td className="py-2 font-mono text-xs">
                  <a
                    className="text-brand underline-offset-2 hover:underline"
                    target="_blank"
                    rel="noreferrer noopener"
                    href={`https://www.google.com/maps?q=${p.lat},${p.lon}`}
                  >
                    {p.lat.toFixed(5)}, {p.lon.toFixed(5)}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.total > PAGE && (
        <Pager
          page={page}
          pageSize={PAGE}
          total={rows.total}
          onPage={setPage}
        />
      )}
    </div>
  );
}

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Card, ErrorNote, Pager, SkeletonLines } from "../components/ui";
import { api, type Halt, type Progress, type Trip, unwrap } from "../lib/api";
import { dateTime } from "../lib/format";
import { etaState, etaText, haltPlace, haltSpan, km, spanText } from "../lib/progress";

const REFRESH_MS = 60_000;
const TABLE_PAGE = 10;
export const MAP_HALTS = 200;

const every = (trip: Trip) => (trip.status === "open" ? REFRESH_MS : false);

export function useProgress(trip: Trip) {
  return useQuery({
    queryKey: ["trip", trip.id, "progress"],
    queryFn: () => unwrap(api.GET("/api/v1/trips/{trip_id}/progress", { params: { path: { trip_id: trip.id } } })),
    refetchInterval: every(trip),
  });
}

/** The newest halts for the map; the table pages through all of them. */
export function useMapHalts(trip: Trip) {
  return useQuery({
    queryKey: ["trip", trip.id, "halts", "map"],
    queryFn: () =>
      unwrap(api.GET("/api/v1/trips/{trip_id}/halts", { params: { path: { trip_id: trip.id }, query: { page: 1, page_size: MAP_HALTS } } })),
    refetchInterval: every(trip),
  });
}

type CardProps = { trip: Trip; progress: Progress | undefined; error: unknown; stale: boolean };

export function ProgressCard({ trip, progress, error, stale }: CardProps) {
  if (error) {
    return (
      <Card title="Progress">
        <ErrorNote error={error} />
      </Card>
    );
  }
  if (!progress) {
    return (
      <Card title="Progress">
        <SkeletonLines lines={3} />
      </Card>
    );
  }
  const { eta, why } = etaState({
    status: trip.status,
    hasDestination: !!trip.destination,
    lastAt: progress.last_at,
    remainingKm: progress.remaining_km,
    etaAt: progress.eta_at,
  });
  const halt = progress.halt;
  return (
    <Card
      title="Progress"
      actions={halt && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">halted</span>}
    >
      <dl className="grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-muted">Travelled</dt>
        <dd>{km(progress.distance_km)}</dd>
        <dt className="text-muted">Left</dt>
        <dd>{km(progress.remaining_km)}</dd>
        <dt className="text-muted">ETA</dt>
        <dd>
          {eta ? (
            <>
              {etaText(eta)}
              <span className="block text-xs text-muted">straight-line estimate</span>
            </>
          ) : (
            <span className="text-muted">{why}</span>
          )}
        </dd>
        {halt && (
          <>
            <dt className="text-muted">Halted</dt>
            <dd>
              {spanText(haltSpan(halt, progress.last_at, stale))}
              <span className="block text-xs text-muted">
                {haltPlace(halt.place)} · since {dateTime(halt.started_at)}
              </span>
              {stale && <span className="block text-xs text-muted">No signal since {dateTime(progress.last_at)}</span>}
            </dd>
          </>
        )}
      </dl>
    </Card>
  );
}

export function HaltsTable({ trip, lastAt, stale }: { trip: Trip; lastAt: string | null | undefined; stale: boolean }) {
  const [page, setPage] = useState(1);
  const rows = useQuery({
    queryKey: ["trip", trip.id, "halts", page],
    queryFn: () =>
      unwrap(api.GET("/api/v1/trips/{trip_id}/halts", { params: { path: { trip_id: trip.id }, query: { page, page_size: TABLE_PAGE } } })),
    placeholderData: keepPreviousData,
    refetchInterval: every(trip),
  });
  if (rows.isError) {
    return (
      <Card title="Halts">
        <ErrorNote error={rows.error} />
      </Card>
    );
  }
  if (!rows.data || rows.data.total === 0) return null;
  return (
    <Card title={`Halts (${rows.data.total})`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-xl text-sm">
          <thead className="text-left text-xs text-muted uppercase">
            <tr className="border-b border-line">
              <th className="py-2 pr-3 font-medium">Started</th>
              <th className="py-2 pr-3 font-medium">Ended</th>
              <th className="py-2 pr-3 font-medium">Duration</th>
              <th className="py-2 pr-3 font-medium">Place</th>
              <th className="py-2 font-medium">Lat, lon</th>
            </tr>
          </thead>
          <tbody>
            {rows.data.items.map((h: Halt) => (
              <tr key={h.id} className="border-b border-line last:border-0">
                <td className="py-2 pr-3 whitespace-nowrap">{dateTime(h.started_at)}</td>
                <td className="py-2 pr-3 whitespace-nowrap">
                  {h.ended_at ? dateTime(h.ended_at) : <span className="font-semibold text-amber-700 dark:text-amber-400">still halted</span>}
                </td>
                <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{spanText(haltSpan(h, lastAt, stale))}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{haltPlace(h.place)}</td>
                <td className="py-2 font-mono text-xs">
                  <a className="text-brand underline-offset-2 hover:underline" target="_blank" rel="noreferrer noopener" href={`https://www.google.com/maps?q=${h.lat},${h.lon}`}>
                    {h.lat.toFixed(5)}, {h.lon.toFixed(5)}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} pageSize={TABLE_PAGE} total={rows.data.total} onPage={setPage} />
    </Card>
  );
}

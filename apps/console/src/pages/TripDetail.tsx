import { keepPreviousData, useIsFetching, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Copy, Link2, MessageCircle, RefreshCw, Send } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { Button, Card, cx, EmptyState, ErrorNote, LiveDot, Pager, Skeleton, SkeletonLines, StatusBadge } from "../components/ui";
import { api, type DriverSession, isStatus, type PathPoint, type Position, type Trip, unwrap } from "../lib/api";
import { dateTime, driverMessage, sendFailure, sendRefused, timeAgo, tripLive, whatsappUrl } from "../lib/format";
import { type TripSource, useTripSource } from "../lib/tripSource";
import { HaltsTable, MAP_HALTS, ProgressCard, useMapHalts, useProgress } from "./TripProgress";

const TripMap = lazy(() => import("../components/TripMap"));
const MAP_PAGE = 1000;
const MAP_MAX_PAGES = 5;
const TABLE_PAGE = 20;

/** Every stored fix for the map, a thousand per request, capped so a month-long trip cannot stall the tab. */
async function wholePath(src: TripSource, id: number): Promise<PathPoint[]> {
  const out: PathPoint[] = [];
  for (let page = 1; page <= MAP_MAX_PAGES; page++) {
    const res = await src.path(id, page, MAP_PAGE);
    out.push(...res.items);
    if (out.length >= res.total) break;
  }
  return out;
}

export function TripDetail() {
  const id = Number(useParams().id);
  const src = useTripSource();
  const open = (t?: Trip) => t?.status === "open";
  const trip = useQuery({ queryKey: [src.key, id], queryFn: () => src.trip(id) });
  const position = useQuery({
    queryKey: [src.key, id, "position"],
    queryFn: () =>
      src.position(id).catch((e) => {
        if (isStatus(e, 404)) return null;
        throw e;
      }),
    refetchInterval: () => (open(trip.data) ? 15_000 : false),
  });
  const path = useQuery({
    queryKey: [src.key, id, "path", "all"],
    queryFn: () => wholePath(src, id),
    refetchInterval: () => (open(trip.data) ? 60_000 : false),
  });

  if (trip.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-56" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-[45vh] min-h-72 rounded-2xl md:h-[60vh] lg:col-span-2" />
          <div className="space-y-4">
            <Card title="Current position">
              <SkeletonLines />
            </Card>
            <Card title="Progress">
              <SkeletonLines />
            </Card>
          </div>
        </div>
      </div>
    );
  }
  if (trip.isError) return <ErrorNote error={isStatus(trip.error, 404) ? new Error("Trip not found") : trip.error} />;
  return <TripView trip={trip.data} position={position.data ?? null} path={path.data} />;
}

function TripView({ trip: t, position: pos, path }: { trip: Trip; position: Position | null; path: PathPoint[] | undefined }) {
  const open = (x: Trip) => x.status === "open";
  const id = t.id;
  const src = useTripSource();
  const manage = src.useCanWrite();
  const progress = useProgress(t);
  const halts = useMapHalts(t);

  return (
    <div className="stagger space-y-4">
      <Link to={src.home} className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeft className="size-4" />
        Trips
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <LiveDot live={tripLive({ status: t.status, last_seen_at: pos?.at })} />
        <h1 className="text-xl font-bold">{t.vehicle_no}</h1>
        <StatusBadge status={t.status} />
        <span className="text-sm text-muted">{[t.truck_ref, t.external_ref].filter(Boolean).join(" · ")}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Refresh tripId={id} />
          {manage && open(t) && <CloseTrip trip={t} />}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Suspense fallback={<Skeleton className="h-[45vh] min-h-72 rounded-2xl md:h-[60vh]" />}>
            <TripMap trip={t} path={path ?? []} position={pos} halts={halts.data?.items} />
          </Suspense>
          {path && path.length >= MAP_PAGE * MAP_MAX_PAGES && (
            <p className="mt-2 text-xs text-muted">Map shows the first {MAP_PAGE * MAP_MAX_PAGES} fixes; the table has them all.</p>
          )}
          {halts.data && halts.data.total > MAP_HALTS && (
            <p className="mt-2 text-xs text-muted">Map shows the newest {MAP_HALTS} halts; the table has them all.</p>
          )}
        </div>
        <div className="stagger space-y-4">
          <Card
            title="Current position"
            actions={pos?.stale && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">stale</span>}
          >
            {pos ? (
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted">Seen</dt>
                <dd>{timeAgo(pos.at)}</dd>
                <dt className="text-muted">Source</dt>
                <dd className="capitalize">{pos.source}</dd>
                <dt className="text-muted">Accuracy</dt>
                <dd>{pos.accuracy_m == null ? "–" : `${Math.round(pos.accuracy_m)} m`}</dd>
                <dt className="text-muted">Lat, lon</dt>
                <dd>
                  <a className="text-brand underline-offset-2 hover:underline" target="_blank" rel="noreferrer noopener" href={`https://www.google.com/maps?q=${pos.lat},${pos.lon}`}>
                    {pos.lat.toFixed(5)}, {pos.lon.toFixed(5)}
                  </a>
                </dd>
              </dl>
            ) : (
              <EmptyState animation="radar" title="No position yet" hint={!open(t) ? "This trip closed without a location." : manage ? "Send the driver link below. The truck appears once the driver starts sharing." : "The truck appears once the driver starts sharing."} />
            )}
          </Card>
          <ProgressCard trip={t} progress={progress.data} error={progress.error} stale={!!pos?.stale} />
          {manage && open(t) && <DriverLink trip={t} />}
          <Card title="Trip">
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-muted">Driver</dt>
              <dd>{t.driver_number}</dd>
              <dt className="text-muted">Destination</dt>
              <dd>{t.destination ? t.destination.label ?? `${t.destination.lat}, ${t.destination.lon}` : "–"}</dd>
              <dt className="text-muted">Opened</dt>
              <dd>{dateTime(t.opened_at)}</dd>
              <dt className="text-muted">Closed</dt>
              <dd>{dateTime(t.closed_at)}</dd>
            </dl>
          </Card>
        </div>
      </div>
      <HaltsTable trip={t} lastAt={progress.data?.last_at} stale={!!pos?.stale} />
      <PathTable tripId={id} />
    </div>
  );
}

/** Fetch everything on this page again now, instead of waiting for the next automatic check. */
function Refresh({ tripId }: { tripId: number }) {
  const qc = useQueryClient();
  const key = [useTripSource().key, tripId];
  const busy = useIsFetching({ queryKey: key }) > 0;
  return (
    <Button tone="ghost" disabled={busy} onClick={() => void qc.invalidateQueries({ queryKey: key })}>
      <RefreshCw className={cx("size-4", busy && "animate-spin")} />
      Refresh
    </Button>
  );
}

function CloseTrip({ trip }: { trip: Trip }) {
  const qc = useQueryClient();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 5_000);
    return () => clearTimeout(id);
  }, [armed]);
  const close = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/trips/{trip_id}/close", { params: { path: { trip_id: trip.id } } })),
    onSuccess: (t) => {
      qc.setQueryData(["trip", trip.id], t);
      void qc.invalidateQueries({ queryKey: ["trips"] });
    },
  });
  return (
    <Button tone={armed ? "danger" : "ghost"} disabled={close.isPending} onClick={() => (armed ? close.mutate() : setArmed(true))}>
      {armed ? "Confirm: close trip" : "Close trip"}
    </Button>
  );
}

function AutoSend({ trip }: { trip: Trip }) {
  const qc = useQueryClient();
  const key = ["trip", trip.id, "link-sends"];
  const sends = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET("/api/v1/trips/{trip_id}/driver-link/sends", { params: { path: { trip_id: trip.id }, query: { page: 1, page_size: 1 } } })),
    refetchInterval: (q) => (q.state.data?.items[0]?.status === "queued" ? 2_000 : false),
  });
  const send = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/trips/{trip_id}/driver-link/sends", { params: { path: { trip_id: trip.id } } })),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const last = sends.data?.items[0];
  const queued = last?.status === "queued";
  const off = isStatus(send.error, 503);
  const refused = send.error ? new Error(sendRefused(send.error instanceof Error ? send.error.message : "Something went wrong")) : null;
  return (
    <div className="space-y-2">
      <Button className="w-full sm:w-auto" onClick={() => send.mutate()} disabled={send.isPending || queued || off}>
        <Send className="size-4" />
        {queued ? "Sending…" : last ? "Send again on WhatsApp" : "Send to driver on WhatsApp"}
      </Button>
      <ErrorNote error={refused} />
      {last && (
        <p className={cx("text-xs", last.status === "failed" ? "text-red-700 dark:text-red-400" : "text-muted")} aria-live="polite">
          {last.status === "queued" && "Queued. It goes out within a few seconds."}
          {last.status === "sent" && `Sent ${timeAgo(last.sent_at)} (${dateTime(last.sent_at)}). WhatsApp accepted it; delivery is not confirmed.`}
          {last.status === "failed" && `Last send failed: ${sendFailure(last.error)}.`}
        </p>
      )}
    </div>
  );
}

function DriverLink({ trip }: { trip: Trip }) {
  const [session, setSession] = useState<DriverSession | null>(null);
  const [copied, setCopied] = useState(false);
  const mint = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/driver/session", { params: { query: { trip_id: trip.id, kind: "link" } } })),
    onSuccess: setSession,
  });
  const copy = async () => {
    if (!session) return;
    await navigator.clipboard.writeText(session.link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2_000);
  };
  return (
    <Card title="Driver link">
      <AutoSend trip={trip} />
      <p className="mt-4 mb-2 border-t border-line pt-3 text-xs font-medium text-muted uppercase">Or send it yourself</p>
      {session ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-surface px-3 py-2 text-xs break-all text-muted">{session.link}</p>
          <p className="text-xs text-muted">Valid until {dateTime(session.expires_at)}. Anyone with this link can post this truck's location — send it only to the driver.</p>
          <div className="flex flex-wrap gap-2">
            <Button tone="ghost" onClick={copy}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <a href={whatsappUrl(trip.driver_number, driverMessage(trip.vehicle_no, session.link))} target="_blank" rel="noreferrer noopener">
              <Button>
                <MessageCircle className="size-4" />
                Send on WhatsApp
              </Button>
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">The driver opens the link and taps Start sharing. Location flows while the page is open.</p>
          <ErrorNote error={mint.error} />
          <Button tone="ghost" onClick={() => mint.mutate()} disabled={mint.isPending}>
            <Link2 className="size-4" />
            Create link
          </Button>
        </div>
      )}
    </Card>
  );
}

function PathTable({ tripId }: { tripId: number }) {
  const [page, setPage] = useState(1);
  const src = useTripSource();
  const rows = useQuery({
    queryKey: [src.key, tripId, "path", page],
    queryFn: () => src.path(tripId, page, TABLE_PAGE),
    placeholderData: keepPreviousData,
  });
  if (!rows.data || rows.data.total === 0) return null;
  return (
    <Card title={`Fixes (${rows.data.total})`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-md text-sm">
          <thead className="text-left text-xs text-muted uppercase">
            <tr className="border-b border-line">
              <th className="py-2 pr-3 font-medium">Time</th>
              <th className="py-2 pr-3 font-medium">Source</th>
              <th className="py-2 font-medium">Lat, lon</th>
            </tr>
          </thead>
          <tbody>
            {rows.data.items.map((p) => (
              <tr key={`${p.at}-${p.source}`} className="border-b border-line last:border-0">
                <td className="py-2 pr-3">{dateTime(p.at)}</td>
                <td className="py-2 pr-3 capitalize">{p.source}</td>
                <td className="py-2 font-mono text-xs">{p.lat.toFixed(5)}, {p.lon.toFixed(5)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} pageSize={TABLE_PAGE} total={rows.data.total} onPage={setPage} />
    </Card>
  );
}

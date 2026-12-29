import {
  keepPreviousData,
  useIsFetching,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  MessageCircle,
  RefreshCw,
  Send,
} from "lucide-react";
import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router";

import {
  Button,
  Card,
  cx,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  LiveDot,
  Pager,
  Skeleton,
  SkeletonLines,
  StatusBadge,
} from "../components/ui";
import {
  api,
  type DriverSession,
  isStatus,
  type PathPoint,
  type Position,
  type Trip,
  type TripPoint,
  unwrap,
} from "../lib/api";
import {
  dateTime,
  driverMessage,
  sendFailure,
  sendRefused,
  timeAgo,
  tripLive,
  whatsappUrl,
} from "../lib/format";
import { plan, roadText } from "../lib/journey";
import { pointWhy, speedText, visitText } from "../lib/progress";
import { localDay } from "../lib/days";
import { type TripSource, useTripSource } from "../lib/tripSource";
import { ShareCard } from "./ShareCard";
import { TripDays } from "./TripDays";
import { TripEdit } from "./TripEdit";
import { ClosureNote, PapersCard } from "./TripPapers";
import {
  HaltsTable,
  MAP_HALTS,
  ProgressCard,
  useMapHalts,
  useProgress,
} from "./TripProgress";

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
  const trip = useQuery({
    queryKey: [src.key, id],
    queryFn: () => src.trip(id),
    refetchInterval: (q) => (open(q.state.data) ? 60_000 : false),
  });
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
  if (trip.isError)
    return (
      <ErrorNote
        error={
          isStatus(trip.error, 404) ? new Error("Trip not found") : trip.error
        }
      />
    );
  return (
    <TripView
      trip={trip.data}
      position={position.data ?? null}
      path={path.data}
    />
  );
}

function TripView({
  trip: t,
  position: pos,
  path,
}: {
  trip: Trip;
  position: Position | null;
  path: PathPoint[] | undefined;
}) {
  const open = (x: Trip) => x.status === "open";
  const id = t.id;
  const src = useTripSource();
  const manage = src.useCanWrite();
  const progress = useProgress(t);
  const halts = useMapHalts(t);
  const [closing, setClosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const drawn = useMemo(
    () =>
      day && path ? path.filter((p) => localDay(p.at) === day) : (path ?? []),
    [path, day],
  );
  const from = t.origin ?? t.start_point;
  const journey = plan(t, null).line.length > 0;
  const road = useQuery({
    queryKey: [
      src.key,
      id,
      "route",
      from?.lat,
      from?.lon,
      t.destination?.lat,
      t.destination?.lon,
    ],
    queryFn: () => src.route(id),
    enabled: journey,
    staleTime: Infinity,
    retry: false,
  });
  const qc = useQueryClient();
  const addressOf = useCallback(
    (lat: number, lon: number) =>
      qc
        .fetchQuery({
          queryKey: ["address", lat.toFixed(4), lon.toFixed(4)],
          queryFn: () => src.address(id, lat, lon),
          staleTime: Infinity,
        })
        .then((a) => a.address ?? null),
    [qc, src, id],
  );

  return (
    <div className="stagger space-y-4">
      <Link
        to={src.home}
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        Trips
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <LiveDot live={tripLive({ status: t.status, last_seen_at: pos?.at })} />
        <h1 className="text-xl font-bold">{t.vehicle_no}</h1>
        <StatusBadge status={t.status} />
        <span className="text-sm text-muted">
          {[t.truck_ref, t.external_ref].filter(Boolean).join(" · ")}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Refresh tripId={id} />
          {manage && open(t) && !closing && !editing && (
            <Button tone="ghost" onClick={() => setEditing(true)}>
              Edit trip
            </Button>
          )}
          {manage && open(t) && !closing && !editing && (
            <Button tone="ghost" onClick={() => setClosing(true)}>
              Close trip
            </Button>
          )}
        </div>
      </div>
      {manage && open(t) && closing && (
        <CloseTrip trip={t} onCancel={() => setClosing(false)} />
      )}
      {manage && open(t) && editing && (
        <TripEdit trip={t} onDone={() => setEditing(false)} />
      )}
      <ClosureNote trip={t} />

      <div className="grid items-start gap-4 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 lg:col-span-2">
          <Suspense
            fallback={
              <Skeleton className="h-[45vh] min-h-72 rounded-2xl md:h-[60vh]" />
            }
          >
            <TripMap
              trip={t}
              path={drawn}
              position={pos}
              halts={halts.data?.items}
              road={road.data?.route}
              addressOf={addressOf}
            />
          </Suspense>
          {journey && !road.isPending && (
            <p className="mt-2 text-xs text-muted">
              {road.data?.route
                ? `Grey line: the road from start to destination, ${roadText(road.data.route)}.`
                : "Dashed line: straight from start to destination, not the road."}{" "}
              Click a point on the map for its address, latitude and longitude.
            </p>
          )}
          {path && path.length >= MAP_PAGE * MAP_MAX_PAGES && (
            <p className="mt-2 text-xs text-muted">
              Map shows the first {MAP_PAGE * MAP_MAX_PAGES} fixes; the table
              has them all.
            </p>
          )}
          {halts.data && halts.data.total > MAP_HALTS && (
            <p className="mt-2 text-xs text-muted">
              Map shows the newest {MAP_HALTS} halts; the table has them all.
            </p>
          )}
          {day && (
            <p className="mt-2 text-xs font-semibold text-brand">
              The blue path shows one day only. Choose "Whole trip" below to see
              all of it.
            </p>
          )}
          <div className="mt-4">
            <TripDays
              path={path ?? []}
              capped={!!path && path.length >= MAP_PAGE * MAP_MAX_PAGES}
              shown={day}
              onShow={setDay}
            />
          </div>
        </div>
        <div className="stagger space-y-4 lg:row-span-2">
          <Card
            title="Current position"
            actions={
              pos?.stale && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  stale
                </span>
              )
            }
          >
            {pos ? (
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted">Seen</dt>
                <dd>{timeAgo(pos.at)}</dd>
                <dt className="text-muted">Source</dt>
                <dd className="capitalize">{pos.source}</dd>
                <dt className="text-muted">Speed</dt>
                <dd>{speedText(pos.speed_kmh, pos.stale)}</dd>
                {pos.battery_pct != null && (
                  <>
                    <dt className="text-muted">Phone battery</dt>
                    <dd
                      className={cx(
                        pos.battery_pct <= 15 &&
                          "font-semibold text-red-700 dark:text-red-400",
                      )}
                    >
                      {pos.battery_pct}%
                    </dd>
                  </>
                )}
                <dt className="text-muted">Accuracy</dt>
                <dd>
                  {pos.accuracy_m == null
                    ? "–"
                    : `${Math.round(pos.accuracy_m)} m`}
                </dd>
                <dt className="text-muted">Lat, lon</dt>
                <dd>
                  <a
                    className="text-brand underline-offset-2 hover:underline"
                    target="_blank"
                    rel="noreferrer noopener"
                    href={`https://www.google.com/maps?q=${pos.lat},${pos.lon}`}
                  >
                    {pos.lat.toFixed(5)}, {pos.lon.toFixed(5)}
                  </a>
                </dd>
              </dl>
            ) : (
              <EmptyState
                animation="radar"
                title="No position yet"
                hint={
                  !open(t)
                    ? "This trip closed without a location."
                    : manage
                      ? "Send the driver link below. The truck appears once the driver starts sharing."
                      : "The truck appears once the driver starts sharing."
                }
              />
            )}
          </Card>
          <ProgressCard
            trip={t}
            progress={progress.data}
            error={progress.error}
            stale={!!pos?.stale}
          />
          <Card title="Start and end">
            <dl className="grid grid-cols-2 gap-y-3 text-sm">
              <TripEnd
                label="Started"
                dot="bg-green-600"
                point={t.start_point}
                why={pointWhy("start", t.status)}
              />
              <TripEnd
                label="Ended"
                dot="bg-red-600"
                point={t.end_point}
                why={pointWhy("end", t.status)}
              />
            </dl>
          </Card>
          <Card title="Loading and unloading">
            {t.origin || t.destination ? (
              <div className="space-y-4">
                {t.origin && (
                  <Visit
                    label={t.origin.label ?? "Loading place"}
                    arrived={t.origin_arrived_at}
                    left={t.origin_left_at}
                    open={open(t)}
                    lastAt={pos?.at}
                  />
                )}
                {t.destination && (
                  <Visit
                    label={t.destination.label ?? "Unloading place"}
                    arrived={t.destination_arrived_at}
                    left={t.destination_left_at}
                    open={open(t)}
                    lastAt={pos?.at}
                  />
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">
                This trip has no loading or unloading place, so arrival times
                are not known.
              </p>
            )}
          </Card>
          {manage && open(t) && <DriverLink trip={t} />}
          {manage && <ShareCard trip={t} />}
          <PapersCard trip={t} />
          <Card title="Trip">
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-muted">Driver</dt>
              <dd>{t.driver_number}</dd>
              <dt className="text-muted">Destination</dt>
              <dd>
                {t.destination
                  ? (t.destination.label ??
                    `${t.destination.lat}, ${t.destination.lon}`)
                  : "–"}
              </dd>
              <dt className="text-muted">Opened</dt>
              <dd>{dateTime(t.opened_at)}</dd>
              <dt className="text-muted">Closed</dt>
              <dd>{dateTime(t.closed_at)}</dd>
            </dl>
          </Card>
        </div>
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <HaltsTable
            trip={t}
            lastAt={progress.data?.last_at}
            stale={!!pos?.stale}
          />
          <PathTable tripId={id} />
        </div>
      </div>
    </div>
  );
}

type VisitProps = {
  label: string;
  arrived: string | null | undefined;
  left: string | null | undefined;
  open: boolean;
  lastAt: string | undefined;
};

function Visit({ label, arrived, left, open, lastAt }: VisitProps) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold break-words">{label}</p>
      <dl className="grid grid-cols-2 gap-y-1 text-sm">
        <dt className="text-muted">Arrived</dt>
        <dd>{dateTime(arrived)}</dd>
        <dt className="text-muted">Left</dt>
        <dd>{dateTime(left)}</dd>
        <dt className="text-muted">Time there</dt>
        <dd>{visitText({ arrived, left, open, lastAt })}</dd>
      </dl>
    </div>
  );
}

function TripEnd({
  label,
  dot,
  point,
  why,
}: {
  label: string;
  dot: string;
  point: TripPoint | null | undefined;
  why: string;
}) {
  return (
    <>
      <dt className="flex items-center gap-2 self-start text-muted">
        <span className={cx("size-2.5 rounded-full", dot)} />
        {label}
      </dt>
      <dd>
        {point ? (
          <>
            <a
              className="text-brand underline-offset-2 hover:underline"
              target="_blank"
              rel="noreferrer noopener"
              href={`https://www.google.com/maps?q=${point.lat},${point.lon}`}
            >
              {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
            </a>
            <span className="block text-xs text-muted">
              {dateTime(point.at)}
            </span>
          </>
        ) : (
          <span className="text-muted">{why}</span>
        )}
      </dd>
    </>
  );
}

/** Fetch everything on this page again now, instead of waiting for the next automatic check. */
function Refresh({ tripId }: { tripId: number }) {
  const qc = useQueryClient();
  const key = [useTripSource().key, tripId];
  const busy = useIsFetching({ queryKey: key }) > 0;
  return (
    <Button
      tone="ghost"
      disabled={busy}
      onClick={() => void qc.invalidateQueries({ queryKey: key })}
    >
      <RefreshCw className={cx("size-4", busy && "animate-spin")} />
      Refresh
    </Button>
  );
}

function CloseTrip({ trip, onCancel }: { trip: Trip; onCancel: () => void }) {
  const qc = useQueryClient();
  const [comment, setComment] = useState("");
  const close = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/trips/{trip_id}/close", {
          params: { path: { trip_id: trip.id } },
          body: { comment: comment.trim() || null },
        }),
      ),
    onSuccess: (t) => {
      qc.setQueryData(["trip", trip.id], t);
      void qc.invalidateQueries({ queryKey: ["trips"] });
    },
  });
  return (
    <Card title="Close this trip?">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          close.mutate();
        }}
      >
        <p className="text-sm text-muted">
          Tracking stops and the trip cannot be opened again.
        </p>
        <Field label="Closing note (optional)">
          <Input
            maxLength={500}
            placeholder="Unloaded, 2 bags short"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </Field>
        <ErrorNote error={close.error} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" tone="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" tone="danger" disabled={close.isPending}>
            {close.isPending ? "Closing…" : "Close trip"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AutoSend({ trip }: { trip: Trip }) {
  const qc = useQueryClient();
  const key = ["trip", trip.id, "link-sends"];
  const sends = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/trips/{trip_id}/driver-link/sends", {
          params: {
            path: { trip_id: trip.id },
            query: { page: 1, page_size: 1 },
          },
        }),
      ),
    refetchInterval: (q) =>
      q.state.data?.items[0]?.status === "queued" ? 2_000 : false,
  });
  const send = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/trips/{trip_id}/driver-link/sends", {
          params: { path: { trip_id: trip.id } },
        }),
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const last = sends.data?.items[0];
  const queued = last?.status === "queued";
  const off = isStatus(send.error, 503);
  const refused = send.error
    ? new Error(
        sendRefused(
          send.error instanceof Error
            ? send.error.message
            : "Something went wrong",
        ),
      )
    : null;
  return (
    <div className="space-y-2">
      <Button
        className="w-full sm:w-auto"
        onClick={() => send.mutate()}
        disabled={send.isPending || queued || off}
      >
        <Send className="size-4" />
        {queued
          ? "Sending…"
          : last
            ? "Send again on WhatsApp"
            : "Send to driver on WhatsApp"}
      </Button>
      <ErrorNote error={refused} />
      {last && (
        <p
          className={cx(
            "text-xs",
            last.status === "failed"
              ? "text-red-700 dark:text-red-400"
              : "text-muted",
          )}
          aria-live="polite"
        >
          {last.status === "queued" &&
            "Queued. It goes out within a few seconds."}
          {last.status === "sent" &&
            `Sent ${timeAgo(last.sent_at)} (${dateTime(last.sent_at)}). WhatsApp accepted it; delivery is not confirmed.`}
          {last.status === "failed" &&
            `Last send failed: ${sendFailure(last.error)}.`}
        </p>
      )}
    </div>
  );
}

function DriverLink({ trip }: { trip: Trip }) {
  const [session, setSession] = useState<DriverSession | null>(null);
  const [copied, setCopied] = useState(false);
  const mint = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/driver/session", {
          params: { query: { trip_id: trip.id, kind: "link" } },
        }),
      ),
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
      <p className="mt-4 mb-2 border-t border-line pt-3 text-xs font-medium text-muted uppercase">
        Or send it yourself
      </p>
      {session ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-surface px-3 py-2 text-xs break-all text-muted">
            {session.link}
          </p>
          <p className="text-xs text-muted">
            Valid until {dateTime(session.expires_at)}. Anyone with this link
            can post this truck's location — send it only to the driver.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button tone="ghost" onClick={copy}>
              {copied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
            <a
              href={whatsappUrl(
                trip.driver_number,
                driverMessage(trip.vehicle_no, session.link),
              )}
              target="_blank"
              rel="noreferrer noopener"
            >
              <Button>
                <MessageCircle className="size-4" />
                Send on WhatsApp
              </Button>
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            The driver opens the link and taps Start sharing. Location flows
            while the page is open.
          </p>
          <ErrorNote error={mint.error} />
          <Button
            tone="ghost"
            onClick={() => mint.mutate()}
            disabled={mint.isPending}
          >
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
              <tr
                key={`${p.at}-${p.source}`}
                className="border-b border-line last:border-0"
              >
                <td className="py-2 pr-3">{dateTime(p.at)}</td>
                <td className="py-2 pr-3 capitalize">{p.source}</td>
                <td className="py-2 font-mono text-xs">
                  {p.lat.toFixed(5)}, {p.lon.toFixed(5)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager
        page={page}
        pageSize={TABLE_PAGE}
        total={rows.data.total}
        onPage={setPage}
      />
    </Card>
  );
}

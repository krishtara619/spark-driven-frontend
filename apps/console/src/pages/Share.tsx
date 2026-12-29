import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, MapPinned, Truck } from "lucide-react";
import { lazy, Suspense, useMemo } from "react";
import { useLocation } from "react-router";

import { ThemeSwitch } from "../components/ThemeSwitch";
import { Card, cx, ErrorNote, Skeleton } from "../components/ui";
import { api, isStatus, type PathPoint, type SharedTrip, unwrap } from "../lib/api";
import { dateTime, timeAgo } from "../lib/format";
import { etaText, km } from "../lib/progress";
import { headline } from "../lib/share";

const TripMap = lazy(() => import("../components/TripMap"));
const REFRESH_MS = 30_000;
const NO_PATH: PathPoint[] = [];
const TONE = {
  moving: { Icon: Truck, look: "bg-brand/10 text-brand" },
  done: { Icon: CheckCircle2, look: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" },
  waiting: { Icon: Clock, look: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
};

/** Public: the token rides in the fragment, so it reaches our API as a header and nothing else. */
export function Share() {
  const token = useLocation().hash.slice(1);
  const trip = useQuery({
    queryKey: ["share", token],
    queryFn: () => unwrap(api.GET("/api/v1/share", { params: { header: { authorization: `Bearer ${token}` } } })),
    enabled: token !== "",
    refetchInterval: (q) => (q.state.data?.status === "closed" || isStatus(q.state.error, 404) ? false : REFRESH_MS),
  });
  const ended = token === "" || isStatus(trip.error, 404);
  return (
    <div className="min-h-full">
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-2 px-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-teal-500 to-brand-strong text-white">
            <MapPinned className="size-4.5" />
          </span>
          <span className="min-w-0 truncate font-semibold">{(!ended && trip.data?.company) || "Live truck location"}</span>
          <ThemeSwitch className="ml-auto" />
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-4">
        {ended ? (
          <Card title="This link does not work any more">
            <p className="text-sm text-muted">It was ended, it has expired, or part of it is missing. Ask the company that sent it for a new one.</p>
          </Card>
        ) : trip.data ? (
          <SharedView trip={trip.data} />
        ) : trip.isError ? (
          <ErrorNote error={new Error("The location could not be loaded. This page tries again by itself.")} />
        ) : (
          <>
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-[45vh] min-h-72 rounded-2xl md:h-[60vh]" />
          </>
        )}
      </main>
    </div>
  );
}

export function SharedView({ trip: t }: { trip: SharedTrip }) {
  const { title, tone } = headline(t);
  const { Icon, look } = TONE[tone];
  const { origin, destination } = t;
  const onMap = useMemo(() => ({ id: 0, origin, destination }), [origin, destination]);
  const places = [origin?.label && `from ${origin.label}`, destination?.label && `to ${destination.label}`].filter(Boolean).join(" ");
  const facts: [string, string][] = [
    ...(t.eta_at && !t.arrived_at ? [["Expected", `about ${etaText(t.eta_at)}`] as [string, string]] : []),
    ...(t.remaining_km && !t.arrived_at ? [["Left to go", `about ${km(t.remaining_km)}`] as [string, string]] : []),
    ...(t.arrived_at ? [["Arrived", dateTime(t.arrived_at)] as [string, string]] : []),
    ...(t.left_at ? [["Left the place", dateTime(t.left_at)] as [string, string]] : []),
    ["Last seen", t.position ? timeAgo(t.position.at) : "not yet"],
  ];
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold", look)} role="status">
            <Icon className="size-4 shrink-0" />
            {title}
          </span>
          <span className="font-mono text-lg font-bold tracking-wide">{t.vehicle_no}</span>
          {places && <span className="min-w-0 text-sm break-words text-muted">{places}</span>}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Suspense fallback={<Skeleton className="h-[45vh] min-h-72 rounded-2xl md:h-[60vh]" />}>
        <TripMap trip={onMap} path={NO_PATH} position={t.position ?? null} live={t.status === "open" && !t.arrived_at} />
      </Suspense>
      <p className="text-xs text-muted">The time and distance are estimates from a straight line, not from the road. This page updates by itself.</p>
    </>
  );
}

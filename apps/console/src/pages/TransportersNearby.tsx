import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, LocateFixed, MessageCircle, Phone } from "lucide-react";
import { type FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";

import { Button, Card, cx, ErrorNote, Input, Pager, Select } from "../components/ui";
import { api, unwrap } from "../lib/api";
import { useMe } from "../lib/auth";
import { km, parseLatLon } from "../lib/drivers";
import { timeAgo } from "../lib/format";
import { nearbyError, waLink } from "../lib/nearbyGrant";
import { initials } from "../lib/tenantView";
import { FreeBadge } from "./drivers/DriverBits";

const DriverMap = lazy(() => import("../components/DriverMap"));
const PAGE_SIZE = 20;
const RADII = [10, 25, 50, 100, 200];
const FRESH = [
  { value: 60, label: "Seen in the last hour" },
  { value: 360, label: "Last 6 hours" },
  { value: 1440, label: "Last 24 hours" },
];

/** Which transporters have a truck near a place, nearest first. The API refuses anyone without the permission. */
export default function TransportersNearby() {
  const me = useMe().data;
  const [params, setParams] = useSearchParams();
  const lat = params.get("lat");
  const lon = params.get("lon");
  const center = lat !== null && lon !== null && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lon)) ? { lat: Number(lat), lon: Number(lon) } : null;
  const radius = Number(params.get("r") ?? 50) || 50;
  const fresh = Number(params.get("fresh") ?? 60) || 60;
  const busy = params.get("busy") === "1" && !!me?.is_platform_admin;
  const page = Number(params.get("page") ?? 1) || 1;
  const [selected, setSelected] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [typedBad, setTypedBad] = useState(false);
  const [locating, setLocating] = useState<string | null>(null);
  const rowRefs = useRef(new Map<number, HTMLButtonElement>());
  const allowed = me?.transporter_nearby ?? false;

  const set = (next: Record<string, string | number>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) merged.set(k, String(v));
    if (!("page" in next)) merged.delete("page");
    setParams(merged, { replace: true });
  };
  const pick = (la: number, lo: number) => {
    setSelected(null);
    set({ lat: la, lon: lo });
  };

  const results = useQuery({
    queryKey: ["transporters", "nearby", { center, radius, fresh, busy, page }],
    enabled: center !== null && allowed,
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/transporters/nearby", {
          params: { query: { lat: center!.lat, lon: center!.lon, radius_km: radius, fresh_min: fresh, include_busy: busy, page, page_size: PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const items = center ? (results.data?.items ?? []) : [];

  useEffect(() => {
    if (selected !== null) rowRefs.current.get(selected)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  if (me && !allowed) return <Navigate to="/transporters" replace />;

  const useTyped = (e: FormEvent) => {
    e.preventDefault();
    const p = parseLatLon(typed);
    setTypedBad(p === null);
    if (p) pick(p.lat, p.lon);
  };
  const useMine = () => {
    if (!("geolocation" in navigator)) return setLocating("This browser cannot share its location.");
    setLocating("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(null);
        pick(Number(p.coords.latitude.toFixed(5)), Number(p.coords.longitude.toFixed(5)));
      },
      () => setLocating("Location was not shared. Tap the map instead."),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  };

  return (
    <div className="stagger space-y-4">
      <Link to="/transporters" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        Transporters
      </Link>
      <div>
        <h1 className="text-xl font-bold">Find transporters nearby</h1>
        <p className="mt-1 text-sm text-muted">{busy ? "Every truck with a recent position, free or on a trip." : "Trucks whose driver has switched on Free for load."}</p>
      </div>

      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <form onSubmit={useTyped} className="flex flex-1 gap-2">
            <Input placeholder="Tap the map, or paste 28.61, 77.21" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Coordinates" aria-invalid={typedBad} />
            <Button type="submit" tone="ghost">
              Go
            </Button>
            <Button type="button" tone="ghost" onClick={useMine} aria-label="Use my location" title="Use my location">
              <LocateFixed className="size-4" />
            </Button>
          </form>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select aria-label="Radius" value={radius} onChange={(e) => set({ r: e.target.value })} className="sm:w-28">
              {RADII.map((r) => (
                <option key={r} value={r}>
                  {r} km
                </option>
              ))}
            </Select>
            <Select aria-label="Seen within" value={fresh} onChange={(e) => set({ fresh: e.target.value })} className="sm:w-48">
              {FRESH.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
            {me?.is_platform_admin && (
              <label className="col-span-2 flex items-center gap-2 text-sm whitespace-nowrap">
                <input type="checkbox" className="size-4 accent-brand" checked={busy} onChange={(e) => set({ busy: e.target.checked ? "1" : "0" })} />
                Also trucks that are not free
              </label>
            )}
          </div>
        </div>
        {typedBad && <p className="mt-2 text-sm text-red-700 dark:text-red-400">Type latitude and longitude, like 28.61, 77.21.</p>}
        {locating && <p className="mt-2 text-sm text-muted">{locating}</p>}
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3">
          <Suspense fallback={<div className="h-[45vh] min-h-72 animate-pulse rounded-xl bg-panel lg:h-[65vh]" />}>
            <DriverMap
              center={center}
              radiusKm={radius}
              pins={items.flatMap((i) => i.drivers.map((d) => ({ id: d.id, lat: d.lat, lon: d.lon, free: d.available })))}
              selected={selected}
              onPick={pick}
              onSelect={setSelected}
            />
          </Suspense>
        </div>
        <Card className="min-w-0 lg:col-span-2" title={center && results.data ? `${results.data.total} within ${radius} km` : "Results"}>
          {!center ? (
            <p className="py-6 text-center text-sm text-muted">Tap the map where you need a truck.</p>
          ) : (
            <>
              <ErrorNote error={nearbyError(results.error)} />
              {results.data?.truncated && (
                <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Very many trucks here; showing the first 2,000 checked. Narrow the radius for a complete list.
                </p>
              )}
              {results.isPending ? (
                <p className="py-6 text-center text-sm text-muted">Searching…</p>
              ) : items.length === 0 ? (
                !results.error && <p className="py-6 text-center text-sm text-muted">No transporter has a free truck here. Try a wider radius.</p>
              ) : (
                <ul className={cx("max-h-[60vh] divide-y divide-line overflow-y-auto", results.isPlaceholderData && "opacity-60")}>
                  {items.map(({ transporter: t, distance_km, drivers_nearby, free, drivers }) => (
                    <li key={t.id} className="py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-teal-500 to-brand-strong text-xs font-bold text-white">{initials(t.name)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{t.name}</span>
                          <span className="block truncate text-xs text-muted">
                            {t.number} · {drivers_nearby} {drivers_nearby === 1 ? "truck" : "trucks"} here · {free} free
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">{km(distance_km)}</span>
                        <a href={`tel:${t.number}`} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink" aria-label={`Call ${t.name}`} title="Call">
                          <Phone className="size-4" />
                        </a>
                        <a href={waLink(t.number)} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink" aria-label={`WhatsApp ${t.name}`} title="WhatsApp">
                          <MessageCircle className="size-4" />
                        </a>
                      </div>
                      <ul className="mt-2 space-y-1 sm:ml-13">
                        {drivers.map((d) => (
                          <li key={d.id}>
                            <button
                              type="button"
                              ref={(node) => {
                                if (node) rowRefs.current.set(d.id, node);
                                else rowRefs.current.delete(d.id);
                              }}
                              aria-pressed={selected === d.id}
                              onClick={() => setSelected(d.id)}
                              className={cx("flex min-h-10 w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-surface", selected === d.id && "bg-surface")}
                            >
                              <span className="font-medium">{d.name}</span>
                              <span className="text-muted">
                                {d.vehicle_no ?? "No vehicle"} · seen {timeAgo(d.at)}
                              </span>
                              <span className="ml-auto flex items-center gap-2">
                                <FreeBadge free={d.available} />
                                <span className="font-semibold tabular-nums">{km(d.distance_km)}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                        {drivers_nearby > drivers.length && <li className="px-2 text-xs text-muted">and {drivers_nearby - drivers.length} more here</li>}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
              {results.data && <Pager page={page} pageSize={PAGE_SIZE} total={results.data.total} onPage={(p) => set({ page: p })} />}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, LocateFixed, Phone } from "lucide-react";
import {
  type FormEvent,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router";

import {
  Button,
  Card,
  cx,
  ErrorNote,
  Input,
  Pager,
  Segmented,
  Select,
} from "../../components/ui";
import { api, type Driver, unwrap } from "../../lib/api";
import { km, parseLatLon } from "../../lib/drivers";
import {
  FLEET_MAX_PAGES,
  FLEET_PAGE,
  fleetView,
  wholeFleet,
} from "../../lib/fleet";
import { timeAgo } from "../../lib/format";
import { FreeBadge, PresenceDot } from "./DriverBits";

const DriverMap = lazy(() => import("../../components/DriverMap"));
const PAGE_SIZE = 50;
const RADII = [10, 25, 50, 100, 200];
const FRESH = [
  { value: 60, label: "Seen in the last hour" },
  { value: 360, label: "Last 6 hours" },
  { value: 1440, label: "Last 24 hours" },
];

/** Tap the map (or type coordinates) to find the drivers around a place, nearest first. State lives in the URL. */
export default function Nearby() {
  const [params, setParams] = useSearchParams();
  const lat = params.get("lat");
  const lon = params.get("lon");
  const center =
    lat !== null &&
    lon !== null &&
    !Number.isNaN(Number(lat)) &&
    !Number.isNaN(Number(lon))
      ? { lat: Number(lat), lon: Number(lon) }
      : null;
  const radius = Number(params.get("r") ?? 50) || 50;
  const fresh = Number(params.get("fresh") ?? 60) || 60;
  const freeOnly = params.get("free") !== "0";
  const page = Number(params.get("page") ?? 1) || 1;
  const all = params.get("all") === "1";
  const [selected, setSelected] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [typedBad, setTypedBad] = useState(false);
  const [locating, setLocating] = useState<string | null>(null);
  const rowRefs = useRef(new Map<number, HTMLLIElement>());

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
    queryKey: ["nearby", { center, radius, fresh, freeOnly, page }],
    enabled: center !== null && !all,
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/drivers/nearby", {
          params: {
            query: {
              lat: center!.lat,
              lon: center!.lon,
              radius_km: radius,
              fresh_min: fresh,
              available_only: freeOnly,
              page,
              page_size: PAGE_SIZE,
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const items = center ? (results.data?.items ?? []) : [];
  const fleet = useQuery({
    queryKey: ["fleet", { freeOnly }],
    enabled: all,
    queryFn: () =>
      wholeFleet((p) =>
        unwrap(
          api.GET("/api/v1/drivers", {
            params: {
              query: {
                status: "active",
                available: freeOnly ? true : undefined,
                page: p,
                page_size: FLEET_PAGE,
              },
            },
          }),
        ),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const everyone = useMemo(
    () => fleetView(fleet.data?.drivers ?? []),
    [fleet.data],
  );
  const setMode = (mode: "near" | "all") => {
    setSelected(null);
    const merged = new URLSearchParams(params);
    merged.delete("page");
    if (mode === "all") merged.set("all", "1");
    else merged.delete("all");
    setParams(merged, { replace: true });
  };

  useEffect(() => {
    if (selected !== null)
      rowRefs.current
        .get(selected)
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  const useTyped = (e: FormEvent) => {
    e.preventDefault();
    const p = parseLatLon(typed);
    setTypedBad(p === null);
    if (p) pick(p.lat, p.lon);
  };
  const useMine = () => {
    if (!("geolocation" in navigator))
      return setLocating("This browser cannot share its location.");
    setLocating("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(null);
        pick(
          Number(p.coords.latitude.toFixed(5)),
          Number(p.coords.longitude.toFixed(5)),
        );
      },
      () => setLocating("Location was not shared. Tap the map instead."),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  };

  return (
    <div className="stagger space-y-4">
      <Link
        to="/drivers"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        Drivers
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">
          {all ? "All drivers on the map" : "Find drivers nearby"}
        </h1>
        <Segmented
          label="What to show"
          value={all ? "all" : "near"}
          onChange={setMode}
          options={[
            { value: "near", label: "Near a place" },
            { value: "all", label: "All drivers" },
          ]}
        />
      </div>

      {all && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-muted">
              Every active driver of your company, wherever he is. No place or
              radius needed.
            </p>
            <label className="flex items-center gap-2 whitespace-nowrap">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={freeOnly}
                onChange={(e) => set({ free: e.target.checked ? "1" : "0" })}
              />
              Free for load only
            </label>
          </div>
        </Card>
      )}
      {all && (
        <Fleet
          loading={fleet.isPending}
          error={fleet.error}
          stale={fleet.isPlaceholderData}
          total={fleet.data?.total ?? 0}
          capped={!!fleet.data?.capped}
          view={everyone}
          freeOnly={freeOnly}
          page={page}
          onPage={(p) => set({ page: p })}
          selected={selected}
          onSelect={setSelected}
        />
      )}

      {!all && (
        <Card>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <form onSubmit={useTyped} className="flex flex-1 gap-2">
              <Input
                placeholder="Tap the map, or paste 28.61, 77.21"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-label="Coordinates"
                aria-invalid={typedBad}
              />
              <Button type="submit" tone="ghost">
                Go
              </Button>
              <Button
                type="button"
                tone="ghost"
                onClick={useMine}
                aria-label="Use my location"
                title="Use my location"
              >
                <LocateFixed className="size-4" />
              </Button>
            </form>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Select
                aria-label="Radius"
                value={radius}
                onChange={(e) => set({ r: e.target.value })}
                className="sm:w-28"
              >
                {RADII.map((r) => (
                  <option key={r} value={r}>
                    {r} km
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Seen within"
                value={fresh}
                onChange={(e) => set({ fresh: e.target.value })}
                className="sm:w-48"
              >
                {FRESH.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </Select>
              <label className="col-span-2 flex items-center gap-2 text-sm whitespace-nowrap">
                <input
                  type="checkbox"
                  className="size-4 accent-brand"
                  checked={freeOnly}
                  onChange={(e) => set({ free: e.target.checked ? "1" : "0" })}
                />
                Free for load only
              </label>
            </div>
          </div>
          {typedBad && (
            <p className="mt-2 text-sm text-red-700 dark:text-red-400">
              Type latitude and longitude, like 28.61, 77.21.
            </p>
          )}
          {locating && <p className="mt-2 text-sm text-muted">{locating}</p>}
        </Card>
      )}

      {!all && (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            <Suspense
              fallback={
                <div className="h-[45vh] min-h-72 animate-pulse rounded-xl bg-panel lg:h-[65vh]" />
              }
            >
              <DriverMap
                center={center}
                radiusKm={radius}
                pins={items.flatMap((i) =>
                  i.driver.last_location
                    ? [
                        {
                          id: i.driver.id,
                          lat: i.driver.last_location.lat,
                          lon: i.driver.last_location.lon,
                          free: i.driver.available,
                        },
                      ]
                    : [],
                )}
                selected={selected}
                onPick={pick}
                onSelect={setSelected}
              />
            </Suspense>
          </div>
          <Card
            className="min-w-0 lg:col-span-2"
            title={
              center && results.data
                ? `${results.data.total} within ${radius} km`
                : "Results"
            }
          >
            {!center ? (
              <p className="py-6 text-center text-sm text-muted">
                Tap the map where you need a truck.
              </p>
            ) : (
              <>
                <ErrorNote error={results.error} />
                {results.data?.truncated && (
                  <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    Very many drivers here; showing the first 2,000 checked.
                    Narrow the radius for a complete list.
                  </p>
                )}
                {results.isPending ? (
                  <p className="py-6 text-center text-sm text-muted">
                    Searching…
                  </p>
                ) : items.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    {freeOnly
                      ? "No free drivers here. Try a wider radius, or include busy drivers."
                      : "No drivers here. Try a wider radius."}
                  </p>
                ) : (
                  <ul
                    className={cx(
                      "max-h-[55vh] divide-y divide-line overflow-y-auto",
                      results.isPlaceholderData && "opacity-60",
                    )}
                  >
                    {items.map(({ driver: d, distance_km }) => (
                      <li
                        key={d.id}
                        ref={(node) => {
                          if (node) rowRefs.current.set(d.id, node);
                          else rowRefs.current.delete(d.id);
                        }}
                        className={cx(
                          "flex items-center gap-3 rounded-lg px-2 py-2.5",
                          selected === d.id && "bg-surface",
                        )}
                        onClick={() => setSelected(d.id)}
                      >
                        <PresenceDot driver={d} />
                        <span className="min-w-0 flex-1">
                          <Link
                            to={`/drivers/${d.id}`}
                            className="block truncate font-semibold"
                          >
                            {d.name}
                          </Link>
                          <span className="block truncate text-xs text-muted">
                            {[d.vehicle_no, d.transporter_ref]
                              .filter(Boolean)
                              .join(" · ") || "No vehicle"}{" "}
                            · seen {timeAgo(d.last_location?.at)}
                          </span>
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          <span className="text-sm font-semibold tabular-nums">
                            {km(distance_km)}
                          </span>
                          <FreeBadge free={d.available} />
                        </span>
                        <a
                          href={`tel:${d.number}`}
                          className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink"
                          aria-label={`Call ${d.name}`}
                          title="Call"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Phone className="size-4" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {results.data && (
                  <Pager
                    page={page}
                    pageSize={PAGE_SIZE}
                    total={results.data.total}
                    onPage={(p) => set({ page: p })}
                  />
                )}
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

type FleetProps = {
  loading: boolean;
  error: unknown;
  stale: boolean;
  total: number;
  capped: boolean;
  view: ReturnType<typeof fleetView>;
  freeOnly: boolean;
  page: number;
  onPage: (page: number) => void;
  selected: number | null;
  onSelect: (id: number | null) => void;
};

/** Every located driver of the company on one map, last seen first in the list (HLD §36). */
function Fleet({
  loading,
  error,
  stale,
  total,
  capped,
  view,
  freeOnly,
  page,
  onPage,
  selected,
  onSelect,
}: FleetProps) {
  const rowRefs = useRef(new Map<number, HTMLLIElement>());
  const at = view.located.findIndex((d) => d.id === selected);
  const shown = at >= 0 ? Math.floor(at / PAGE_SIZE) + 1 : page;
  const rows = view.located.slice((shown - 1) * PAGE_SIZE, shown * PAGE_SIZE);
  useEffect(() => {
    if (selected !== null)
      rowRefs.current
        .get(selected)
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected, shown]);
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <div className="min-w-0 lg:col-span-3">
        <Suspense
          fallback={
            <div className="h-[45vh] min-h-72 animate-pulse rounded-xl bg-panel lg:h-[65vh]" />
          }
        >
          <DriverMap
            center={null}
            radiusKm={0}
            pins={view.pins}
            selected={selected}
            onPick={() => onSelect(null)}
            onSelect={onSelect}
            fitPins
          />
        </Suspense>
      </div>
      <Card
        className="min-w-0 lg:col-span-2"
        title={loading ? "Drivers" : `${view.located.length} on the map`}
      >
        <ErrorNote error={error} />
        {capped && (
          <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            This company has {total} active drivers; the first{" "}
            {FLEET_PAGE * FLEET_MAX_PAGES} are shown.
          </p>
        )}
        {loading ? (
          <p className="py-6 text-center text-sm text-muted">
            Loading drivers…
          </p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            {freeOnly
              ? "No free driver has sent a location. Untick “Free for load only” to see everyone."
              : "No driver has sent a location yet."}
          </p>
        ) : (
          <ul
            className={cx(
              "max-h-[55vh] divide-y divide-line overflow-y-auto",
              stale && "opacity-60",
            )}
          >
            {rows.map((d: Driver) => (
              <li
                key={d.id}
                ref={(node) => {
                  if (node) rowRefs.current.set(d.id, node);
                  else rowRefs.current.delete(d.id);
                }}
                className={cx(
                  "flex items-center gap-3 rounded-lg px-2 py-2.5",
                  selected === d.id && "bg-surface",
                )}
                onClick={() => onSelect(d.id)}
              >
                <PresenceDot driver={d} />
                <span className="min-w-0 flex-1">
                  <Link
                    to={`/drivers/${d.id}`}
                    className="block truncate font-semibold"
                  >
                    {d.name}
                  </Link>
                  <span className="block truncate text-xs text-muted">
                    {[d.vehicle_no, d.transporter_ref]
                      .filter(Boolean)
                      .join(" · ") || "No vehicle"}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="text-xs whitespace-nowrap text-muted">
                    seen {timeAgo(d.last_location?.at)}
                  </span>
                  <FreeBadge free={d.available} />
                </span>
                <a
                  href={`tel:${d.number}`}
                  className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink"
                  aria-label={`Call ${d.name}`}
                  title="Call"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Phone className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        )}
        {view.unlocated > 0 && !loading && (
          <p className="pt-2 text-xs text-muted">
            {view.unlocated} more{" "}
            {view.unlocated === 1 ? "driver has" : "drivers have"} never sent a
            location, so {view.unlocated === 1 ? "he is" : "they are"} not on
            the map.
          </p>
        )}
        {view.located.length > PAGE_SIZE && (
          <Pager
            page={shown}
            pageSize={PAGE_SIZE}
            total={view.located.length}
            onPage={(p) => {
              onSelect(null);
              onPage(p);
            }}
          />
        )}
      </Card>
    </div>
  );
}

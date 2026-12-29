import "maplibre-gl/dist/maplibre-gl.css";

import maplibregl, { type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

import type { Halt, PathPoint, Position, Trip } from "../lib/api";
import { bounds, circle, type LngLat } from "../lib/geo";
import { FLOW_STEP_MS, flowDash, flowLine } from "../lib/flow";
import { dateTime } from "../lib/format";
import { facesLeft, glide, trail } from "../lib/glide";
import { nearest, pingText, plan, type Road } from "../lib/journey";
import { haltShapes, tripEnds } from "../lib/progress";
import { applyTheme, EMPTY, INDIA, STYLE } from "./mapStyle";
import { useTheme } from "./ThemeSwitch";
import { loadIcon, TRIP_TRUCKS } from "./truckIcon";

type MapTrip = Pick<Trip, "id"> & Partial<Pick<Trip, "origin" | "destination" | "start_point" | "end_point">>;
type Props = {
  trip: MapTrip;
  path: PathPoint[];
  position: (Pick<Position, "lat" | "lon"> & Partial<Pick<Position, "at">>) | null;
  halts?: Halt[];
  road?: Road | null;
  addressOf?: (lat: number, lon: number) => Promise<string | null>;
  /** False for a trip that is over: the line to the destination stops moving. */
  live?: boolean;
};
type Ping = { title: string; lat: number; lon: number; at?: string | null; address?: string | null };

const CLICKABLE = ["now", "now-halo", "ends", "halts", "path"]; // the halo answers for the truck before its picture is placed
const PLACES = [
  ["origin", "O", "#16a34a", "Loading place"],
  ["destination", "D", "#dc2626", "Unloading place"],
] as const;

const GLIDE_MS = 2000;

const lineOf = (coordinates: LngLat[]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates } });
const truckAt = (at: LngLat | null, left: boolean) => ({
  type: "FeatureCollection" as const,
  features: at ? [{ type: "Feature" as const, properties: { left }, geometry: { type: "Point" as const, coordinates: at } }] : [],
});

function shapes({ trip, path, position }: Props) {
  const fences = [trip.origin, trip.destination].flatMap((g) => (g ? [g] : []));
  const line: LngLat[] = path.map((p) => [p.lon, p.lat]);
  const rings = fences.map((g) => circle(g.lat, g.lon, g.radius_m ?? 500));
  const now: LngLat[] = position && !trip.end_point ? [[position.lon, position.lat]] : []; // a finished trip shows its end dot instead
  return {
    line,
    rings,
    now,
    fences: {
      type: "FeatureCollection" as const,
      features: rings.map((r) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [r] } })),
    },
  };
}

function placeMarker(letter: string, colour: string, title: string): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = letter;
  el.title = title;
  el.setAttribute("aria-label", title);
  el.style.cssText = `width:26px;height:26px;border-radius:9999px;background:#fff;border:3px solid ${colour};color:${colour};font:700 12px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.35);padding:0`;
  return el;
}

/** The small box of a clicked point. Built with textContent only: a place's name is the tenant's own text. */
function pingBox(ping: Ping, addressOf: Props["addressOf"]): HTMLElement {
  const box = document.createElement("div");
  box.style.cssText = "font:12px/1.45 system-ui,sans-serif;color:#0f172a;min-width:190px;max-width:260px";
  const line = (label: string, value: string, bold = false) => {
    const row = document.createElement("div");
    const b = document.createElement("span");
    b.textContent = label ? `${label}: ` : "";
    b.style.color = "#64748b";
    const v = document.createElement("span");
    v.textContent = value;
    if (bold) v.style.fontWeight = "700";
    row.append(b, v);
    box.append(row);
    return v;
  };
  line("", ping.title, true);
  const address = line("Address", ping.address ?? (addressOf ? "Looking up…" : "Not available"));
  line("Latitude", String(+ping.lat.toFixed(7)));
  line("Longitude", String(+ping.lon.toFixed(7)));
  if (ping.at) line("Time", dateTime(ping.at));
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copy";
  copy.style.cssText = "margin-top:6px;padding:3px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font:600 12px system-ui,sans-serif;cursor:pointer";
  let known = ping.address ?? null;
  const put = (asked: boolean) =>
    (navigator.clipboard?.writeText(pingText({ address: known, lat: ping.lat, lon: ping.lon })) ?? Promise.reject(new Error("no clipboard"))).then(
      () => (copy.textContent = "Copied"),
      () => (copy.textContent = asked ? "Could not copy" : "Copy"),
    );
  copy.addEventListener("click", () => void put(true));
  box.append(copy);
  if (ping.address != null || !addressOf) {
    void put(false);
  } else {
    void addressOf(ping.lat, ping.lon)
      .catch(() => null)
      .then((found) => {
        known = found;
        address.textContent = found ?? "Not available";
        void put(false);
      });
  }
  return box;
}

/** Path, the planned journey, the truck and geofences. A click on a point shows its address, latitude and longitude. The truck glides to each new fix. Fits the view once per trip; later updates move the map only to keep the truck in sight. */
export default function TripMap(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const fitted = useRef<number | null>(null);
  const truck = useRef<{ at: LngLat | null; left: boolean; frame: number }>({ at: null, left: false, frame: 0 });
  const latest = useRef(props);
  latest.current = props;
  const popup = useRef<maplibregl.Popup | null>(null);
  const pingOf = useRef<(ping: Ping) => void>(() => undefined);
  const [ready, setReady] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current as HTMLDivElement, style: STYLE, center: INDIA, zoom: 4 });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      m.addSource("fences", { type: "geojson", data: EMPTY });
      m.addSource("plan", { type: "geojson", data: EMPTY });
      m.addSource("flow", { type: "geojson", data: EMPTY });
      m.addSource("path", { type: "geojson", data: EMPTY });
      m.addSource("now", { type: "geojson", data: EMPTY });
      m.addSource("halts", { type: "geojson", data: EMPTY });
      m.addSource("ends", { type: "geojson", data: EMPTY });
      m.addLayer({ id: "fences", type: "fill", source: "fences", paint: { "fill-color": "#0f766e", "fill-opacity": 0.12 } });
      m.addLayer({ id: "fences-edge", type: "line", source: "fences", paint: { "line-color": "#0f766e", "line-width": 1.5, "line-dasharray": [2, 2] } });
      const planLine = { type: "line" as const, source: "plan", layout: { "line-join": "round" as const, "line-cap": "round" as const } };
      m.addLayer({ ...planLine, id: "plan-road", filter: ["==", ["get", "road"], true], paint: { "line-color": "#94a3b8", "line-width": 5, "line-opacity": 0.9 } });
      m.addLayer({
        ...planLine,
        id: "plan-straight",
        filter: ["==", ["get", "road"], false],
        paint: { "line-color": "#94a3b8", "line-width": 2, "line-opacity": 0.5 },
      });
      m.addLayer({ id: "flow-glow", type: "line", source: "flow", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#38bdf8", "line-width": 9, "line-blur": 6, "line-opacity": 0.35 } });
      m.addLayer({ id: "flow", type: "line", source: "flow", layout: { "line-join": "round" }, paint: { "line-color": "#0ea5e9", "line-width": 3, "line-dasharray": flowDash(0), "line-dasharray-transition": { duration: 0 } } });
      m.addLayer({
        id: "path",
        type: "line",
        source: "path",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#2563eb", "line-width": 4 },
      });
      m.addLayer({
        id: "halts",
        type: "circle",
        source: "halts",
        paint: {
          "circle-radius": ["case", ["get", "open"], 8, 5],
          "circle-color": "#d97706",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      m.addLayer({
        id: "ends",
        type: "circle",
        source: "ends",
        paint: {
          "circle-radius": 8,
          "circle-color": ["match", ["get", "which"], "start", "#16a34a", "#dc2626"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 3,
        },
      });
      m.addLayer({ id: "now-halo", type: "circle", source: "now", paint: { "circle-radius": 22, "circle-color": "#2563eb", "circle-opacity": 0.18 } });
      // A dot first, so the position shows even if the pictures fail; the truck replaces it once loaded.
      m.addLayer({
        id: "now",
        type: "circle",
        source: "now",
        paint: { "circle-radius": 7, "circle-color": "#2563eb", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
      });
      void Promise.all(Object.entries(TRIP_TRUCKS).map(async ([name, svg]) => [name, await loadIcon(svg)] as const))
        .then((icons) => {
          if (map.current !== m) return;
          for (const [name, img] of icons) m.addImage(name, img, { pixelRatio: 2 });
          m.removeLayer("now");
          m.addLayer({
            id: "now",
            type: "symbol",
            source: "now",
            layout: {
              "icon-image": ["case", ["get", "left"], "trip-truck-left", "trip-truck"],
              "icon-size": 0.8,
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
          });
        })
        .catch(() => undefined);
      for (const layer of CLICKABLE) {
        m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
      }
      m.on("click", (e) => {
        const { trip, path, position, halts, addressOf } = latest.current;
        const pad = 6;
        const hit = m.queryRenderedFeatures([[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]], { layers: CLICKABLE.filter((l) => m.getLayer(l)) });
        const at: LngLat = [e.lngLat.lng, e.lngLat.lat];
        const top = CLICKABLE.find((l) => hit.some((f) => f.layer.id === l));
        let ping: Ping | null = null;
        if ((top === "now" || top === "now-halo") && position) ping = { title: "Truck now", ...position };
        if (top === "ends") {
          const end = hit.find((f) => f.layer.id === "ends")?.properties.which === "start" ? trip.start_point : trip.end_point;
          if (end) ping = { title: end === trip.start_point ? "Trip started here" : "Trip ended here", ...end };
        }
        if (top === "halts") {
          const halt = nearest(halts ?? [], at);
          if (halt) ping = { title: halt.ended_at ? "Halt" : "Halted here now", lat: halt.lat, lon: halt.lon, at: halt.started_at };
        }
        if (top === "path") {
          const fix = nearest(path, at);
          if (fix) ping = { title: "Truck was here", ...fix };
        }
        if (ping) showPing(m, ping, addressOf);
      });
      setReady(true);
    });
    const showPing = (on: maplibregl.Map, ping: Ping, addressOf: Props["addressOf"]) => {
      popup.current?.remove();
      popup.current = new maplibregl.Popup({ closeButton: true, maxWidth: "280px", offset: 12 })
        .setLngLat([ping.lon, ping.lat])
        .setDOMContent(pingBox(ping, addressOf))
        .addTo(on);
    };
    pingOf.current = (ping) => showPing(m, ping, latest.current.addressOf);
    map.current = m;
    return () => {
      cancelAnimationFrame(truck.current.frame);
      popup.current?.remove();
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (m && ready) applyTheme(m, theme);
  }, [theme, ready]);

  const { trip, path, position, halts, road } = props;
  const { origin, destination } = trip;
  const live = props.live !== false && !trip.end_point;
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const markers = PLACES.flatMap(([which, letter, colour, title]) => {
      const place = which === "origin" ? origin : destination;
      if (!place) return [];
      const el = placeMarker(letter, colour, place.label ?? title);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        pingOf.current({ title, lat: place.lat, lon: place.lon, address: place.label?.trim() || null });
      });
      return [new maplibregl.Marker({ element: el }).setLngLat([place.lon, place.lat]).addTo(m)];
    });
    return () => markers.forEach((x) => x.remove());
  }, [origin, destination, ready]);

  const start = trip.start_point;
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const p = plan({ origin, destination, start_point: start }, road);
    (m.getSource("plan") as GeoJSONSource).setData(p.line.length ? { ...lineOf(p.line), properties: { road: p.road } } : EMPTY);
    // A finished trip keeps its straight line dashed, but nothing is laid over a road it has already driven.
    const ahead = live || !p.road ? flowLine(p.line, position, destination) : [];
    (m.getSource("flow") as GeoJSONSource).setData(ahead.length ? lineOf(ahead) : EMPTY);
  }, [origin, destination, start, road, position, live, ready]);
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !live || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let step = 0;
    let last = 0;
    const tick = (now: number) => {
      if (map.current !== m) return;
      if (now - last >= FLOW_STEP_MS) {
        last = now;
        m.setPaintProperty("flow", "line-dasharray", flowDash(++step));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, ready]);
  useEffect(() => {
    const m = map.current;
    if (m && ready) (m.getSource("halts") as GeoJSONSource).setData(haltShapes(halts ?? []));
  }, [halts, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const s = shapes({ trip, path, position });
    (m.getSource("fences") as GeoJSONSource).setData(s.fences);
    const ends = tripEnds(trip);
    (m.getSource("ends") as GeoJSONSource).setData(ends);

    const t = truck.current;
    const to = s.now[0] ?? null;
    const from = fitted.current === trip.id ? t.at : null;
    const draw = (at: LngLat | null) => {
      t.at = at;
      (m.getSource("now") as GeoJSONSource).setData(truckAt(at, t.left));
      (m.getSource("path") as GeoJSONSource).setData(lineOf(at && to ? trail(s.line, to, at) : s.line));
    };
    cancelAnimationFrame(t.frame);
    const before = s.line[s.line.length - 2];
    if (to) t.left = facesLeft(from ?? before ?? to, to, from ? t.left : false);
    // Follow the truck only when it drives out of a view it was in: a map the user moved elsewhere stays put.
    if (from && to && m.getBounds().contains(from) && !m.getBounds().contains(to)) m.easeTo({ center: to, duration: GLIDE_MS });
    const still = !from || !to || (from[0] === to[0] && from[1] === to[1]);
    if (still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(to);
    } else {
      const start = performance.now();
      const step = (now: number) => {
        if (map.current !== m) return;
        const done = (now - start) / GLIDE_MS;
        draw(glide(from, to, done));
        if (done < 1) t.frame = requestAnimationFrame(step);
      };
      t.frame = requestAnimationFrame(step);
    }

    if (fitted.current === trip.id) return;
    const b = bounds([...s.line, ...s.rings.flat(), ...s.now, ...ends.features.map((f) => f.geometry.coordinates), ...plan(trip, null).line]);
    if (b) m.fitBounds(b, { padding: 48, maxZoom: 14, duration: 0 });
    if (b) fitted.current = trip.id;
  }, [trip, path, position, ready]);

  return <div ref={el} className="h-[45vh] min-h-72 w-full animate-fade overflow-hidden rounded-2xl border border-line shadow-card md:h-[60vh]" />;
}

import "maplibre-gl/dist/maplibre-gl.css";

import maplibregl, { type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

import type { Halt, PathPoint, Position, Trip } from "../lib/api";
import { bounds, circle, type LngLat } from "../lib/geo";
import { facesLeft, glide, trail } from "../lib/glide";
import { haltShapes, tripEnds } from "../lib/progress";
import { applyTheme, EMPTY, INDIA, STYLE } from "./mapStyle";
import { useTheme } from "./ThemeSwitch";
import { loadIcon, TRIP_TRUCKS } from "./truckIcon";

type MapTrip = Pick<Trip, "id"> & Partial<Pick<Trip, "origin" | "destination" | "start_point" | "end_point">>;
type Props = { trip: MapTrip; path: PathPoint[]; position: Pick<Position, "lat" | "lon"> | null; halts?: Halt[] };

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

/** Path, the truck and geofences. The truck glides to each new fix. Fits the view once per trip; later updates move the map only to keep the truck in sight. */
export default function TripMap(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const fitted = useRef<number | null>(null);
  const truck = useRef<{ at: LngLat | null; left: boolean; frame: number }>({ at: null, left: false, frame: 0 });
  const [ready, setReady] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current as HTMLDivElement, style: STYLE, center: INDIA, zoom: 4 });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      m.addSource("fences", { type: "geojson", data: EMPTY });
      m.addSource("path", { type: "geojson", data: EMPTY });
      m.addSource("now", { type: "geojson", data: EMPTY });
      m.addSource("halts", { type: "geojson", data: EMPTY });
      m.addSource("ends", { type: "geojson", data: EMPTY });
      m.addLayer({ id: "fences", type: "fill", source: "fences", paint: { "fill-color": "#0f766e", "fill-opacity": 0.12 } });
      m.addLayer({ id: "fences-edge", type: "line", source: "fences", paint: { "line-color": "#0f766e", "line-width": 1.5, "line-dasharray": [2, 2] } });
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
      setReady(true);
    });
    map.current = m;
    return () => {
      cancelAnimationFrame(truck.current.frame);
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (m && ready) applyTheme(m, theme);
  }, [theme, ready]);

  const { trip, path, position, halts } = props;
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
    const b = bounds([...s.line, ...s.rings.flat(), ...s.now, ...ends.features.map((f) => f.geometry.coordinates)]);
    if (b) m.fitBounds(b, { padding: 48, maxZoom: 14, duration: 0 });
    if (b) fitted.current = trip.id;
  }, [trip, path, position, ready]);

  return <div ref={el} className="h-[45vh] min-h-72 w-full animate-fade overflow-hidden rounded-2xl border border-line shadow-card md:h-[60vh]" />;
}

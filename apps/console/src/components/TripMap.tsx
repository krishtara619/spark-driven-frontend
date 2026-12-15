import "maplibre-gl/dist/maplibre-gl.css";

import maplibregl, { type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

import type { Halt, PathPoint, Position, Trip } from "../lib/api";
import { bounds, circle, type LngLat } from "../lib/geo";
import { haltShapes } from "../lib/progress";
import { applyTheme, EMPTY, INDIA, STYLE } from "./mapStyle";
import { useTheme } from "./ThemeSwitch";

type Props = { trip: Trip; path: PathPoint[]; position: Position | null; halts?: Halt[] };

function shapes({ trip, path, position }: Props) {
  const fences = [trip.origin, trip.destination].flatMap((g) => (g ? [g] : []));
  const line: LngLat[] = path.map((p) => [p.lon, p.lat]);
  const rings = fences.map((g) => circle(g.lat, g.lon, g.radius_m ?? 500));
  const now: LngLat[] = position ? [[position.lon, position.lat]] : [];
  return {
    line,
    rings,
    now,
    path: { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: line } },
    fences: {
      type: "FeatureCollection" as const,
      features: rings.map((r) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [r] } })),
    },
    point: {
      type: "FeatureCollection" as const,
      features: now.map((c) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: c } })),
    },
  };
}

/** Path, current position and geofences. Fits the view once per trip, so a live update never yanks the map. */
export default function TripMap(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const fitted = useRef<number | null>(null);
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
      m.addLayer({ id: "now-halo", type: "circle", source: "now", paint: { "circle-radius": 14, "circle-color": "#2563eb", "circle-opacity": 0.2 } });
      m.addLayer({
        id: "now",
        type: "circle",
        source: "now",
        paint: { "circle-radius": 7, "circle-color": "#2563eb", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
      });
      setReady(true);
    });
    map.current = m;
    return () => {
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
    (m.getSource("path") as GeoJSONSource).setData(s.path);
    (m.getSource("fences") as GeoJSONSource).setData(s.fences);
    (m.getSource("now") as GeoJSONSource).setData(s.point);
    if (fitted.current === trip.id) return;
    const b = bounds([...s.line, ...s.rings.flat(), ...s.now]);
    if (b) {
      m.fitBounds(b, { padding: 48, maxZoom: 14, duration: 0 });
      fitted.current = trip.id;
    }
  }, [trip, path, position, ready]);

  return <div ref={el} className="h-[45vh] min-h-72 w-full animate-fade overflow-hidden rounded-2xl border border-line shadow-card md:h-[60vh]" />;
}

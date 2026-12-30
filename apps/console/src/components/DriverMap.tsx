import "maplibre-gl/dist/maplibre-gl.css";

import maplibregl, { type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

import { bounds, circle, type LngLat } from "../lib/geo";
import { applyTheme, EMPTY, INDIA, STYLE } from "./mapStyle";
import { useTheme } from "./ThemeSwitch";
import { loadIcon, TRUCKS } from "./truckIcon";

export type Pin = { id: number; lat: number; lon: number; free: boolean };
type Props = {
  center: { lat: number; lon: number } | null;
  radiusKm: number;
  pins: Pin[];
  selected: number | null;
  onPick: (lat: number, lon: number) => void;
  onSelect: (id: number) => void;
  /** With no search place, fit the map to the pins instead (all drivers, HLD §36). */
  fitPins?: boolean;
};

const point = (
  lon: number,
  lat: number,
  properties: Record<string, unknown> = {},
) => ({
  type: "Feature" as const,
  properties,
  geometry: { type: "Point" as const, coordinates: [lon, lat] },
});

/** Tap the map to search there. A green truck = free for load, a grey one = busy. Fits the search circle when it changes. */
export default function DriverMap({
  center,
  radiusKm,
  pins,
  selected,
  onPick,
  onSelect,
  fitPins = false,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const fitted = useRef("");
  const area = useRef<[LngLat, LngLat] | null>(null);
  const handlers = useRef({ onPick, onSelect });
  const [ready, setReady] = useState(false);
  const theme = useTheme();
  handlers.current = { onPick, onSelect };

  useEffect(() => {
    const m = new maplibregl.Map({
      container: el.current as HTMLDivElement,
      style: STYLE,
      center: INDIA,
      zoom: 4,
    });
    m.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );
    m.on("load", () => {
      for (const id of ["area", "centre", "pins"])
        m.addSource(id, { type: "geojson", data: EMPTY });
      m.addLayer({
        id: "area",
        type: "fill",
        source: "area",
        paint: { "fill-color": "#2563eb", "fill-opacity": 0.08 },
      });
      m.addLayer({
        id: "area-edge",
        type: "line",
        source: "area",
        paint: {
          "line-color": "#2563eb",
          "line-width": 1.5,
          "line-dasharray": [2, 2],
        },
      });
      m.addLayer({
        id: "centre",
        type: "circle",
        source: "centre",
        paint: {
          "circle-radius": 6,
          "circle-color": "#2563eb",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      // Circles first, so trucks show even if the pictures fail; the pictures replace them once loaded.
      m.addLayer({
        id: "pins",
        type: "circle",
        source: "pins",
        paint: {
          "circle-radius": 7,
          "circle-color": ["case", ["get", "free"], "#059669", "#64748b"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      void Promise.all(
        Object.entries(TRUCKS).map(
          async ([name, svg]) => [name, await loadIcon(svg)] as const,
        ),
      )
        .then((icons) => {
          if (map.current !== m) return;
          for (const [name, img] of icons)
            m.addImage(name, img, { pixelRatio: 2 });
          m.removeLayer("pins");
          m.addLayer({
            id: "pins",
            type: "symbol",
            source: "pins",
            layout: {
              "icon-image": [
                "case",
                ["get", "free"],
                "truck-free",
                "truck-busy",
              ],
              "icon-size": ["case", ["get", "selected"], 0.85, 0.62],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "symbol-sort-key": ["case", ["get", "selected"], 1, 0],
            },
          });
        })
        .catch(() => undefined);
      m.on("click", (e) => {
        const hit = m.queryRenderedFeatures(e.point, { layers: ["pins"] })[0];
        if (hit) handlers.current.onSelect(Number(hit.properties?.id));
        else
          handlers.current.onPick(
            Number(e.lngLat.lat.toFixed(5)),
            Number(e.lngLat.lng.toFixed(5)),
          );
      });
      m.on(
        "mouseenter",
        "pins",
        () => (m.getCanvas().style.cursor = "pointer"),
      );
      m.on("mouseleave", "pins", () => (m.getCanvas().style.cursor = ""));
      setReady(true);
    });
    // The map can start before its grid cell has its final size (lazy load, layout shift): keep it filling the box.
    const watch = new ResizeObserver(() => {
      m.resize();
      if (area.current) m.fitBounds(area.current, { padding: 32, duration: 0 });
    });
    watch.observe(el.current as HTMLDivElement);
    map.current = m;
    return () => {
      watch.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (m && ready) applyTheme(m, theme);
  }, [theme, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const ring = center ? circle(center.lat, center.lon, radiusKm * 1000) : [];
    (m.getSource("area") as GeoJSONSource).setData(
      center
        ? {
            type: "Feature",
            properties: {},
            geometry: { type: "Polygon", coordinates: [ring] },
          }
        : EMPTY,
    );
    (m.getSource("centre") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: center ? [point(center.lon, center.lat)] : [],
    });
    (m.getSource("pins") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: pins.map((p) =>
        point(p.lon, p.lat, {
          id: p.id,
          free: p.free,
          selected: p.id === selected,
        }),
      ),
    });
    const spread = !center && fitPins && pins.length > 0;
    const key = center
      ? `${center.lat},${center.lon},${radiusKm}`
      : spread
        ? `pins:${pins.map((p) => p.id).join(",")}`
        : "";
    const b = spread
      ? bounds(pins.map((p): LngLat => [p.lon, p.lat]))
      : bounds(ring);
    area.current = b;
    if (key !== fitted.current && b) {
      m.fitBounds(b, { padding: 48, duration: 0, maxZoom: 11 });
      fitted.current = key;
    }
  }, [center, radiusKm, pins, selected, ready, fitPins]);

  return (
    <div
      ref={el}
      className="h-[45vh] min-h-72 w-full overflow-hidden rounded-xl border border-line lg:h-[65vh]"
    />
  );
}

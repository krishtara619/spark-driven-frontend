import type maplibregl from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";

import type { LngLat } from "../lib/geo";

const OSM: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

export const STYLE: string | StyleSpecification = import.meta.env.VITE_MAP_STYLE || OSM;
export const INDIA: LngLat = [82.8, 22.6];
export const EMPTY = { type: "FeatureCollection" as const, features: [] };

/** Inverts lightness and turns hues back round, so OSM's light tiles read as a dark map with familiar colours. */
const DARK_TILES = { "raster-brightness-min": 1, "raster-brightness-max": 0.18, "raster-hue-rotate": 180, "raster-saturation": -0.35, "raster-contrast": 0.1 };
const LIGHT_TILES = { "raster-brightness-min": 0, "raster-brightness-max": 1, "raster-hue-rotate": 0, "raster-saturation": 0, "raster-contrast": 0 };

export function applyTheme(m: maplibregl.Map, theme: string) {
  if (!m.getLayer("osm")) return;
  for (const [prop, value] of Object.entries(theme === "dark" ? DARK_TILES : LIGHT_TILES)) m.setPaintProperty("osm", prop, value);
}

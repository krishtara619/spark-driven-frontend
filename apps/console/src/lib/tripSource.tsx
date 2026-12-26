import { createContext, useContext } from "react";

import { api, unwrap } from "./api";
import { useCan } from "./auth";

type ListQuery = { status?: string; q?: string; page: number; page_size: number };
const at = (id: number) => ({ path: { trip_id: id } });

/** Where the trip pages read from. A company reads all its trips; a transporter only those of his drivers. */
const company = {
  key: "trip",
  home: "/trips",
  useCanWrite: () => useCan("trips:write"),
  list: (query: ListQuery) => unwrap(api.GET("/api/v1/trips", { params: { query } })),
  trip: (id: number) => unwrap(api.GET("/api/v1/trips/{trip_id}", { params: at(id) })),
  position: (id: number) => unwrap(api.GET("/api/v1/trips/{trip_id}/position", { params: at(id) })),
  progress: (id: number) => unwrap(api.GET("/api/v1/trips/{trip_id}/progress", { params: at(id) })),
  path: (id: number, page: number, page_size: number) =>
    unwrap(api.GET("/api/v1/trips/{trip_id}/path", { params: { ...at(id), query: { page, page_size } } })),
  halts: (id: number, page: number, page_size: number) =>
    unwrap(api.GET("/api/v1/trips/{trip_id}/halts", { params: { ...at(id), query: { page, page_size } } })),
  route: (id: number) => unwrap(api.GET("/api/v1/trips/{trip_id}/route", { params: at(id) })),
  address: (id: number, lat: number, lon: number) =>
    unwrap(api.GET("/api/v1/trips/{trip_id}/address", { params: { ...at(id), query: { lat, lon } } })),
};

export type TripSource = typeof company;

export const transporterTrips: TripSource = {
  key: "own-trip",
  home: "/transporter/trips",
  useCanWrite: () => false,
  list: (query) => unwrap(api.GET("/api/v1/transporter/trips", { params: { query } })),
  trip: (id) => unwrap(api.GET("/api/v1/transporter/trips/{trip_id}", { params: at(id) })),
  position: (id) => unwrap(api.GET("/api/v1/transporter/trips/{trip_id}/position", { params: at(id) })),
  progress: (id) => unwrap(api.GET("/api/v1/transporter/trips/{trip_id}/progress", { params: at(id) })),
  path: (id, page, page_size) =>
    unwrap(api.GET("/api/v1/transporter/trips/{trip_id}/path", { params: { ...at(id), query: { page, page_size } } })),
  halts: (id, page, page_size) =>
    unwrap(api.GET("/api/v1/transporter/trips/{trip_id}/halts", { params: { ...at(id), query: { page, page_size } } })),
  route: (id) => unwrap(api.GET("/api/v1/transporter/trips/{trip_id}/route", { params: at(id) })),
  address: (id, lat, lon) =>
    unwrap(api.GET("/api/v1/transporter/trips/{trip_id}/address", { params: { ...at(id), query: { lat, lon } } })),
};

export const TripSourceContext = createContext<TripSource>(company);
export const useTripSource = () => useContext(TripSourceContext);

import type { Driver } from "./api";

export const FLEET_PAGE = 100;
export const FLEET_MAX_PAGES = 5;

type Page = { items: Driver[]; total: number };

/** Every driver of the company for the map, a page per request, capped so a huge company cannot stall the tab (HLD §36). */
export async function wholeFleet(
  get: (page: number) => Promise<Page>,
  pageSize = FLEET_PAGE,
  maxPages = FLEET_MAX_PAGES,
) {
  const drivers: Driver[] = [];
  let total = 0;
  for (let page = 1; page <= maxPages; page++) {
    const res = await get(page);
    total = res.total;
    drivers.push(...res.items);
    if (res.items.length < pageSize || drivers.length >= total) break;
  }
  return {
    drivers,
    total,
    capped: drivers.length < total && drivers.length >= pageSize * maxPages,
  };
}

/** Who can be drawn: located drivers, last seen first. The rest are only counted. */
export function fleetView(drivers: Driver[]) {
  const located = drivers
    .filter((d) => d.last_location)
    .sort(
      (a, b) =>
        Date.parse(b.last_location!.at) - Date.parse(a.last_location!.at) ||
        a.id - b.id,
    );
  return {
    located,
    unlocated: drivers.length - located.length,
    pins: located.map((d) => ({
      id: d.id,
      lat: d.last_location!.lat,
      lon: d.last_location!.lon,
      free: d.available,
    })),
  };
}

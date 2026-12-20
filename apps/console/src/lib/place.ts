export type Place = { label: string; lat: string; lon: string; radius_m: string };

/** A name alone counts too: the form then asks for its position instead of dropping it silently. */
export const hasPlace = (p: Place): boolean => [p.label, p.lat, p.lon].some((v) => v.trim() !== "");

export const placeBody = (p: Place) =>
  hasPlace(p) ? { lat: Number(p.lat), lon: Number(p.lon), radius_m: Number(p.radius_m) || 1000, label: p.label.trim() || null } : null;

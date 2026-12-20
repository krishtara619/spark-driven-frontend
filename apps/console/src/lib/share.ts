import type { SharedTrip } from "./api";

export type Headline = { title: string; tone: "moving" | "done" | "waiting" };

/** The one line a customer reads first. */
export function headline(t: Pick<SharedTrip, "status" | "position" | "stale" | "arrived_at" | "left_at">): Headline {
  if (t.status !== "open") return { title: "Trip finished", tone: "done" };
  if (t.arrived_at && !t.left_at) return { title: "Arrived", tone: "done" };
  if (t.arrived_at) return { title: "Delivered, truck has left", tone: "done" };
  if (!t.position) return { title: "Waiting for the first location", tone: "waiting" };
  if (t.stale) return { title: "No fresh location right now", tone: "waiting" };
  return { title: "On the way", tone: "moving" };
}

export const shareMessage = (vehicle: string, url: string): string => `Live location of truck ${vehicle}:\n${url}`;

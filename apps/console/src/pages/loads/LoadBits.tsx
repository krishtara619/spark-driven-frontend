import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "../../components/ui";
import { km } from "../../lib/drivers";
import { dateTime } from "../../lib/format";
import { placeText, STATE_TEXT, timeLeft } from "../../lib/loads";

type End = { area: string; pincode?: string | null; state: string };
type Brief = {
  origin: End;
  destination: End;
  distance_km: number;
  material: string;
  weight_t: number;
  vehicle_type?: string | null;
  vehicles: number;
  loading_at: string;
  basis: string;
  quote_by: string;
  note?: string | null;
};

export function RouteLine({ from, to, className }: { from: End; to: End; className?: string }) {
  return (
    <span className={cx("flex min-w-0 flex-wrap items-center gap-x-2", className)}>
      <span>{placeText(from)}</span>
      <ArrowRight className="size-4 shrink-0 text-muted" aria-label="to" />
      <span>{placeText(to)}</span>
    </span>
  );
}

export const cargo = (l: Pick<Brief, "material" | "weight_t" | "vehicles" | "vehicle_type">) =>
  [l.material, `${l.weight_t} t`, l.vehicles > 1 && `${l.vehicles} vehicles`, l.vehicle_type].filter(Boolean).join(" · ");

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-sm font-medium break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export const loadFacts = (l: Brief): [string, ReactNode][] => [
  ["From", `${placeText(l.origin)}, ${l.origin.state}`],
  ["To", `${placeText(l.destination)}, ${l.destination.state}`],
  ["Distance", `about ${km(l.distance_km)}`],
  ["Material", l.material],
  ["Weight in one vehicle", `${l.weight_t} tons`],
  ["Vehicles", [l.vehicles, l.vehicle_type].filter(Boolean).join(" × ")],
  ["Loading", dateTime(l.loading_at)],
  ["Rate asked", l.basis === "per_ton" ? "per ton" : "per vehicle"],
  ["Last time for a rate", `${dateTime(l.quote_by)} (${timeLeft(l.quote_by)})`],
  ["Note", l.note],
];

const GOOD = "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
const WAIT = "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
const CALM = "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
const TONES: Record<string, string> = { won: GOOD, done: GOOD, confirmed: GOOD, trip: GOOD, asked: WAIT, countered: WAIT, waiting: WAIT, open: WAIT };

export function LoadBadge({ state, children }: { state: string; children?: ReactNode }) {
  return <span className={cx("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold", TONES[state] ?? CALM)}>{children ?? STATE_TEXT[state] ?? state}</span>;
}

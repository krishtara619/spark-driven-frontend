import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { Button, Card, cx, EmptyState, ErrorNote, Field, Input, Reveal, SkeletonLines } from "../../components/ui";
import { api, type Driver, type HisLoadDetail, isStatus, unwrap } from "../../lib/api";
import { km } from "../../lib/drivers";
import { dateTime } from "../../lib/format";
import { DECLINE, declineText, loadError, localInput, needsTruck, perVehicle, rateText, rupees, timeLeft, toIso } from "../../lib/loads";
import { Facts, LoadBadge, loadFacts, RouteLine } from "../loads/LoadBits";

const at = (load_id: number) => ({ path: { load_id } });

function useAnswer<V>(id: number, run: (v: V) => Promise<HisLoadDetail | unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => Promise.all(["own-load", "own-loads", "own-trips"].map((k) => qc.invalidateQueries({ queryKey: k === "own-load" ? [k, id] : [k] }))),
  });
}

export function TransporterLoad() {
  const id = Number(useParams().id);
  const load = useQuery({
    queryKey: ["own-load", id],
    queryFn: () => unwrap(api.GET("/api/v1/transporter/loads/{load_id}", { params: at(id) })),
    refetchInterval: 30_000,
  });
  const l = load.data;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/transporter/loads" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        Loads
      </Link>
      {isStatus(load.error, 404) ? (
        <EmptyState animation="radar" title="This load is no longer available" />
      ) : l ? (
        <LoadView load={l} />
      ) : load.error ? (
        <ErrorNote error={load.error} />
      ) : (
        <Card>
          <SkeletonLines />
        </Card>
      )}
    </div>
  );
}

function LoadView({ load: l }: { load: HisLoadDetail }) {
  const waiting = needsTruck(l);
  const trips = (l.awards ?? []).filter((a) => a.trip_id != null);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">
          <RouteLine from={l.origin} to={l.destination} />
        </h1>
        <LoadBadge state={l.state} />
      </div>
      {l.state === "lost" && <p className="text-sm">This load went to another transporter. Thank you for your rate.</p>}
      {l.state === "declined" && <p className="text-sm text-muted">You said no: {declineText(l.decline_reason).toLowerCase()}.{l.can_quote && " You can still give a rate."}</p>}

      {waiting > 0 && <TruckCard load={l} waiting={waiting} />}
      {trips.length > 0 && (
        <Card title="Your trips">
          <ul className="divide-y divide-line">
            {trips.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{a.vehicle_no}</span>
                  <span className="block text-xs text-muted">{a.driver}</span>
                </span>
                <Link to={`/transporter/trips/${a.trip_id}`}>
                  <Button tone="ghost">See trip</Button>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Load">
        <Facts items={[...loadFacts(l), ["Your nearest truck", l.truck_km != null ? `${km(l.truck_km)} from loading` : null]]} />
        {l.contact_hidden ? (
          <p className="mt-4 rounded-lg bg-surface px-3 py-2 text-xs text-muted">The full address and contact open when the company confirms you.</p>
        ) : (
          <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
            {[["Loading address", l.pickup] as const, ["Unloading address", l.drop] as const].map(
              ([label, p]) =>
                p && (
                  <p key={label}>
                    <span className="block text-xs text-muted">{label}</span>
                    <span className="block break-words">{p.address || p.area}</span>
                    <a href={`https://www.google.com/maps?q=${p.lat},${p.lon}`} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-brand">
                      <MapPin className="size-4" />
                      Open in maps
                    </a>
                  </p>
                ),
            )}
            {l.contact && (
              <a href={`tel:${l.contact.number}`} className="inline-flex items-center gap-1 font-medium text-brand">
                <Phone className="size-4" />
                {[l.contact.name, l.contact.number].filter(Boolean).join(" · ")}
              </a>
            )}
          </div>
        )}
      </Card>

      {l.counter_rate != null && l.mine && <CounterCard load={l} wanted={l.counter_rate} />}
      {l.can_quote ? (
        <RateCard key={l.mine?.quoted_at ?? "new"} load={l} />
      ) : (
        l.mine && (
          <Card title="Your rate">
            <p className="text-lg font-bold">{rateText(l.mine.rate, l.basis)}</p>
            <p className="text-sm text-muted">Sent {dateTime(l.mine.quoted_at)}</p>
          </Card>
        )
      )}
      {(l.can_quote || l.state === "quoted" || waiting > 0) && l.state !== "declined" && <DeclineCard load={l} confirmed={waiting > 0} />}
    </>
  );
}

function CounterCard({ load: l, wanted }: { load: HisLoadDetail; wanted: number }) {
  const accept = useAnswer(l.id, () => unwrap(api.POST("/api/v1/transporter/loads/{load_id}/accept", { params: at(l.id), body: { rate: wanted } })));
  return (
    <Card title="The company asks for a lower rate">
      <div className="space-y-3">
        <p className="text-lg font-bold">
          {rateText(wanted, l.basis)} <span className="text-sm font-normal text-muted">instead of {rupees(l.mine?.rate ?? 0)}</span>
        </p>
        {l.basis === "per_ton" && <p className="text-sm text-muted">{rupees(perVehicle(wanted, l.basis, l.weight_t))} for one vehicle</p>}
        {l.counter_note && <p className="text-sm break-words">“{l.counter_note}”</p>}
        <ErrorNote error={loadError(accept.error)} />
        <Button onClick={() => accept.mutate(undefined)} disabled={accept.isPending}>Yes, I agree</Button>
        <p className="text-xs text-muted">Or give a new rate below.</p>
      </div>
    </Card>
  );
}

function RateCard({ load: l }: { load: HisLoadDetail }) {
  const [f, setF] = useState({
    rate: l.mine ? String(l.mine.rate) : "",
    vehicles: String(l.mine?.vehicles ?? 1),
    reach_at: l.mine?.reach_at ? localInput(new Date(l.mine.reach_at)) : "",
    note: l.mine?.note ?? "",
  });
  const on = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const send = useAnswer(l.id, () =>
    unwrap(
      api.POST("/api/v1/transporter/loads/{load_id}/rate", {
        params: at(l.id),
        body: { rate: Number(f.rate), vehicles: Number(f.vehicles), reach_at: f.reach_at ? toIso(f.reach_at) : null, note: f.note.trim() || null },
      }),
    ),
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate(undefined);
  };
  const rate = Number(f.rate);
  return (
    <form onSubmit={submit}>
      <Card title={l.mine ? "Change your rate" : "Give your rate"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Rate ${l.basis === "per_ton" ? "per ton" : "per vehicle"} (₹)`} hint={l.basis === "per_ton" && rate > 0 ? `${rupees(perVehicle(rate, l.basis, l.weight_t))} for one vehicle` : undefined}>
            <Input required type="number" inputMode="decimal" step="any" min={0.01} max={10000000} value={f.rate} onChange={on("rate")} />
          </Field>
          {l.vehicles > 1 && (
            <Field label="Vehicles you can send" hint={`The load needs ${l.vehicles}`}>
              <Input required type="number" inputMode="numeric" min={1} max={l.vehicles} value={f.vehicles} onChange={on("vehicles")} />
            </Field>
          )}
          <Field label="When you reach loading" hint="Optional">
            <Input type="datetime-local" value={f.reach_at} onChange={on("reach_at")} />
          </Field>
          <Field label="Note" hint="Optional">
            <Input maxLength={300} value={f.note} onChange={on("note")} />
          </Field>
        </div>
        <div className="mt-4 space-y-3">
          <ErrorNote error={loadError(send.error)} />
          <Button type="submit" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send rate"}</Button>
          <p className="text-xs text-muted">{l.counter_rate != null ? "Not higher than your last rate once the time is over." : `You can change it until ${dateTime(l.quote_by)} (${timeLeft(l.quote_by)}).`}</p>
        </div>
      </Card>
    </form>
  );
}

function DeclineCard({ load: l, confirmed }: { load: HisLoadDetail; confirmed: boolean }) {
  const [open, setOpen] = useState(false);
  const no = useAnswer(l.id, (reason: (typeof DECLINE)[number]["value"]) => unwrap(api.POST("/api/v1/transporter/loads/{load_id}/decline", { params: at(l.id), body: { reason } })));
  return (
    <div className="space-y-2">
      <Button tone="ghost" onClick={() => setOpen((x) => !x)} aria-expanded={open}>{confirmed ? "Give this load back" : "Cannot do it"}</Button>
      <Reveal open={open}>
        <div className="space-y-2 rounded-xl border border-line bg-panel p-3">
          <p className="text-sm">{confirmed ? "The company then chooses another transporter. Why?" : "Why?"}</p>
          <div className="flex flex-wrap gap-2">
            {DECLINE.map((d) => (
              <Button key={d.value} tone="ghost" disabled={no.isPending} onClick={() => no.mutate(d.value)}>{d.label}</Button>
            ))}
          </div>
        </div>
      </Reveal>
      <ErrorNote error={loadError(no.error)} />
    </div>
  );
}

// ── confirmed: driver and vehicle ───────────────────────────────────────────

const SHOWN = 8;

function TruckCard({ load: l, waiting }: { load: HisLoadDetail; waiting: number }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [driver, setDriver] = useState<Driver | null>(null);
  const [vehicle, setVehicle] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(id);
  }, [text]);
  const found = useQuery({
    queryKey: ["own-drivers", "pick", q],
    queryFn: () => unwrap(api.GET("/api/v1/transporter/drivers", { params: { query: { q: q || undefined, page: 1, page_size: SHOWN } } })),
  });
  const send = useAnswer(l.id, () =>
    unwrap(api.POST("/api/v1/transporter/loads/{load_id}/truck", { params: at(l.id), body: { driver_id: driver?.id ?? 0, vehicle_no: vehicle.trim() } })).then((r) => {
      setDriver(null);
      setVehicle("");
      return r;
    }),
  );
  const by = (l.awards ?? []).find((a) => a.status === "waiting")?.assign_by;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (driver) send.mutate(undefined);
  };
  const items = (found.data?.items ?? []).filter((d) => d.status !== "disabled");
  return (
    <form onSubmit={submit}>
      <Card title="Confirmed for you: choose driver and vehicle">
        <div className="space-y-3">
          <p className="text-sm text-muted">
            {waiting > 1 && `${waiting} vehicles to name. `}
            {by && `By ${dateTime(by)} (${timeLeft(by)}). `}The trip opens as soon as you send it.
          </p>
          <Input placeholder="Search your drivers" aria-label="Search your drivers" value={text} onChange={(e) => setText(e.target.value)} />
          <ErrorNote error={found.error} />
          <div role="radiogroup" aria-label="Driver" className="divide-y divide-line">
            {items.map((d) => (
              <label key={d.id} className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 py-2", driver?.id === d.id && "bg-surface")}>
                <input
                  type="radio"
                  name="driver"
                  className="size-5 shrink-0 accent-brand"
                  checked={driver?.id === d.id}
                  onChange={() => {
                    setDriver(d);
                    setVehicle(d.vehicle_no ?? "");
                  }}
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{d.name}</span>
                  <span className="block truncate text-xs text-muted">{[d.number, d.vehicle_no, d.available && "free for load"].filter(Boolean).join(" · ")}</span>
                </span>
              </label>
            ))}
          </div>
          {found.data && items.length === 0 && (
            <p className="text-sm text-muted">
              No driver found. <Link to="/transporter/drivers" className="font-medium text-brand">Invite one</Link> first.
            </p>
          )}
          {found.data && found.data.total > SHOWN && <p className="text-xs text-muted">Type more to narrow {found.data.total} drivers.</p>}
          <Field label="Vehicle number">
            <Input required minLength={4} maxLength={40} pattern="[A-Za-z0-9 \-]+" placeholder="HR55AB1234" value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
          </Field>
          <ErrorNote error={loadError(send.error)} />
          <Button type="submit" disabled={!driver || send.isPending}>{send.isPending ? "Sending…" : "Send driver and vehicle"}</Button>
        </div>
      </Card>
    </form>
  );
}

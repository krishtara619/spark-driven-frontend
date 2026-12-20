import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useParams } from "react-router";

import { type Picked, TransporterPicker } from "../../components/TransporterPicker";
import { Button, Card, ConfirmButton, cx, EmptyState, ErrorNote, Field, Input, Pager, Reveal, SkeletonLines, SkeletonRows, Switch } from "../../components/ui";
import { api, isStatus, type LoadAward, type LoadDetail as Load, type LoadOffer, unwrap } from "../../lib/api";
import { useCan } from "../../lib/auth";
import { km } from "../../lib/drivers";
import { dateTime } from "../../lib/format";
import { cheaperRate, declineText, driverLate, loadError, localInput, perVehicle, rateText, rupees, timeLeft, toIso } from "../../lib/loads";
import { Facts, LoadBadge, loadFacts, RouteLine } from "./LoadBits";

const PAGE_SIZE = 25;
const at = (load_id: number) => ({ path: { load_id } });

/** Every change answers with the load as it is now; the comparison is read again. */
function useChange<V>(loadId: number, run: (v: V) => Promise<unknown>, done?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: done,
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ["load", loadId] }), qc.invalidateQueries({ queryKey: ["loads"] })]),
  });
}

export function LoadDetail() {
  const id = Number(useParams().id);
  const canWrite = useCan("trips:write");
  const load = useQuery({
    queryKey: ["load", id],
    queryFn: () => unwrap(api.GET("/api/v1/loads/{load_id}", { params: at(id) })),
    refetchInterval: (q) => (["done", "cancelled"].includes(q.state.data?.status ?? "") ? false : 20_000),
  });
  const back = (
    <Link to="/loads" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
      <ArrowLeft className="size-4" />
      Loads
    </Link>
  );
  const l = load.data;
  if (!l) {
    return (
      <div className="space-y-4">
        {back}
        {isStatus(load.error, 404) ? <EmptyState animation="radar" title="Load not found" /> : load.error ? <ErrorNote error={load.error} /> : <Card><SkeletonLines /></Card>}
      </div>
    );
  }
  const awards = l.awards ?? [];
  return (
    <div className="stagger space-y-4">
      {back}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">
          <RouteLine from={l.origin} to={l.destination} />
        </h1>
        <LoadBadge state={l.status}>{l.status}</LoadBadge>
      </div>
      {l.cancel_reason && <p className="text-sm text-muted">Cancelled: {l.cancel_reason}</p>}
      <Card title="Load">
        <Facts
          items={[
            ...loadFacts(l),
            ["Reference", l.external_ref],
            ["Loading address", l.origin.address],
            ["Unloading address", l.destination.address],
            ["Contact", l.contact && [l.contact.name, l.contact.number].filter(Boolean).join(" · ")],
          ]}
        />
      </Card>
      {awards.length > 0 && (
        <Card title="Confirmed">
          <ul className="divide-y divide-line">
            {awards.map((a) => (
              <AwardRow key={a.id} load={l} award={a} canWrite={canWrite} />
            ))}
          </ul>
        </Card>
      )}
      <Comparison load={l} awards={awards} canWrite={canWrite} />
      {canWrite && l.status === "open" && <MoreCard load={l} />}
      {canWrite && (l.status === "open" || l.status === "confirmed") && <CancelCard load={l} />}
    </div>
  );
}

// ── the rates side by side ──────────────────────────────────────────────────

function Comparison({ load, awards, canWrite }: { load: Load; awards: LoadAward[]; canWrite: boolean }) {
  const [page, setPage] = useState(1);
  const offers = useQuery({
    queryKey: ["load", load.id, "offers", page],
    queryFn: () => unwrap(api.GET("/api/v1/loads/{load_id}/offers", { params: { ...at(load.id), query: { page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
    refetchInterval: load.status === "open" ? 20_000 : false,
  });
  const rows = offers.data?.items ?? [];
  return (
    <Card title={`Rates: ${load.rates} of ${load.asked}`}>
      <ErrorNote error={offers.error} />
      {offers.isPending ? (
        <SkeletonRows rows={3} />
      ) : rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">Nobody has answered yet. The load is open to all your transporters.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((o, i) => (
            <OfferRow
              key={o.id}
              load={load}
              offer={o}
              left={(o.vehicles ?? 1) - awards.filter((a) => a.offer_id === o.id && a.status !== "released").length}
              cheapest={page === 1 && i === 0 && o.status === "quoted"}
              canWrite={canWrite}
            />
          ))}
        </ul>
      )}
      {offers.data && offers.data.total > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={offers.data.total} onPage={setPage} />}
    </Card>
  );
}

type Panel = "confirm" | "counter" | "history" | null;

/** `left`: the vehicles he offered that are not confirmed to him yet. */
function OfferRow({ load, offer: o, left, cheapest, canWrite }: { load: Load; offer: LoadOffer; left: number; cheapest: boolean; canWrite: boolean }) {
  const [panel, setPanel] = useState<Panel>(null);
  const toggle = (p: Panel) => setPanel((was) => (was === p ? null : p));
  const rate = o.status === "quoted" ? (o.rate ?? null) : null;
  const act = canWrite && load.status === "open" && rate !== null;
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {o.transporter}
            {cheapest && <LoadBadge state="won">Lowest</LoadBadge>}
            {o.status === "declined" && <LoadBadge state="declined">{declineText(o.decline_reason)}</LoadBadge>}
            {o.status === "asked" && <LoadBadge state="asked">No answer yet</LoadBadge>}
          </p>
          <p className="text-xs text-muted">
            {o.number && <a href={`tel:${o.number}`} className="hover:text-ink">{o.number}</a>}
            {[
              o.truck_km != null && `free truck ${km(o.truck_km)} from loading`,
              rate !== null && o.reach_at && `reaches ${dateTime(o.reach_at)}`,
              rate !== null && load.vehicles > 1 && `offers ${o.vehicles} of ${load.vehicles} vehicles`,
            ].filter(Boolean).map((t) => ` · ${t}`).join("").slice(o.number ? 0 : 3)}
          </p>
          {rate !== null && o.note && <p className="mt-1 text-sm break-words">“{o.note}”</p>}
          {o.counter_rate != null && <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">You asked for {rateText(o.counter_rate, load.basis)}. Waiting for an answer.</p>}
        </div>
        {rate !== null && (
          <div className="sm:text-right">
            <p className="text-lg font-bold tabular-nums">{rateText(rate, load.basis)}</p>
            {load.basis === "per_ton" && <p className="text-xs text-muted tabular-nums">{rupees(perVehicle(rate, load.basis, load.weight_t))} for one vehicle</p>}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {act && left > 0 && (
          <>
            <Button onClick={() => toggle("confirm")} aria-expanded={panel === "confirm"}>Confirm</Button>
            <Button tone="ghost" onClick={() => toggle("counter")} aria-expanded={panel === "counter"}>Ask for less</Button>
          </>
        )}
        {o.rate != null && <Button tone="ghost" onClick={() => toggle("history")} aria-expanded={panel === "history"}>History</Button>}
      </div>
      <Reveal open={act && left > 0 && panel === "confirm"}>
        {rate !== null && <ConfirmForm load={load} offer={o} rate={rate} left={left} onDone={() => setPanel(null)} />}
      </Reveal>
      <Reveal open={act && left > 0 && panel === "counter"}>
        {rate !== null && <CounterForm load={load} offer={o} rate={rate} onDone={() => setPanel(null)} />}
      </Reveal>
      <Reveal open={panel === "history"}>
        <History load={load} offer={o} />
      </Reveal>
    </li>
  );
}

const Box = ({ children }: { children: ReactNode }) => <div className="mt-3 space-y-3 rounded-xl border border-line bg-surface p-3">{children}</div>;

function ConfirmForm({ load, offer, rate, left, onDone }: { load: Load; offer: LoadOffer; rate: number; left: number; onDone: () => void }) {
  const [vehicles, setVehicles] = useState("1");
  const [reason, setReason] = useState("");
  const confirm = useChange(
    load.id,
    () =>
      unwrap(api.POST("/api/v1/loads/{load_id}/award", { params: at(load.id), body: { offer_id: offer.id, rate, vehicles: Number(vehicles), reason: reason.trim() || null } })),
    onDone,
  );
  const cheaper = cheaperRate(confirm.error);
  const [asksWhy, setAsksWhy] = useState(false);
  if (cheaper !== null && !asksWhy) setAsksWhy(true);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    confirm.mutate(undefined);
  };
  return (
    <form onSubmit={submit}>
      <Box>
        <p className="text-sm">
          Confirm <b>{offer.transporter}</b> at <b>{rateText(rate, load.basis)}</b>? They get the address and contact, and then name the driver and vehicle.
        </p>
        {left > 1 && (
          <Field label="Vehicles to confirm">
            <Input required type="number" min={1} max={left} value={vehicles} onChange={(e) => setVehicles(e.target.value)} className="sm:max-w-40" />
          </Field>
        )}
        {asksWhy && (
          <Field label="Why not the cheaper one?" hint="Kept in your records. Transporters never see it.">
            <Input required autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        )}
        <ErrorNote error={cheaper !== null ? new Error(`A cheaper rate stands: ${rateText(cheaper, load.basis)}. Write why you choose this one.`) : loadError(confirm.error)} />
        <Button type="submit" disabled={confirm.isPending}>{confirm.isPending ? "Confirming…" : "Yes, confirm"}</Button>
      </Box>
    </form>
  );
}

function CounterForm({ load, offer, rate, onDone }: { load: Load; offer: LoadOffer; rate: number; onDone: () => void }) {
  const [wanted, setWanted] = useState("");
  const [note, setNote] = useState("");
  const ask = useChange(
    load.id,
    () =>
      unwrap(
        api.POST("/api/v1/loads/{load_id}/offers/{offer_id}/counter", {
          params: { path: { load_id: load.id, offer_id: offer.id } },
          body: { rate: Number(wanted), note: note.trim() || null },
        }),
      ),
    onDone,
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask.mutate(undefined);
  };
  return (
    <form onSubmit={submit}>
      <Box>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`Your rate (${load.basis === "per_ton" ? "per ton" : "per vehicle"})`} hint={`Below ${rupees(rate)}`}>
            <Input required type="number" inputMode="decimal" step="any" min={0.01} value={wanted} onChange={(e) => setWanted(e.target.value)} />
          </Field>
          <Field label="Note" hint="Optional">
            <Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <ErrorNote error={loadError(ask.error)} />
        <Button type="submit" disabled={ask.isPending}>{ask.isPending ? "Sending…" : "Send"}</Button>
      </Box>
    </form>
  );
}

const SAID: Record<string, string> = { rate: "gave", counter: "You asked for", accepted: "agreed to" };

function History({ load, offer }: { load: Load; offer: LoadOffer }) {
  const [page, setPage] = useState(1);
  const rows = useQuery({
    queryKey: ["load", load.id, "history", offer.id, page],
    queryFn: () =>
      unwrap(api.GET("/api/v1/loads/{load_id}/offers/{offer_id}/history", { params: { path: { load_id: load.id, offer_id: offer.id }, query: { page, page_size: PAGE_SIZE } } })),
  });
  return (
    <Box>
      <ErrorNote error={rows.error} />
      {rows.isPending && <SkeletonLines lines={2} />}
      <ol className="space-y-2 text-sm">
        {rows.data?.items.map((h, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-x-3">
            <span>
              {h.side === "company" ? SAID.counter : `${offer.transporter} ${SAID[h.kind] ?? h.kind}`} <b>{rateText(h.rate, load.basis)}</b>
              {h.note && <span className="text-muted"> · {h.note}</span>}
            </span>
            <span className="text-xs text-muted">{dateTime(h.created_at)}</span>
          </li>
        ))}
      </ol>
      {rows.data && rows.data.total > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={rows.data.total} onPage={setPage} />}
    </Box>
  );
}

// ── after confirming ────────────────────────────────────────────────────────

const AWARD_TEXT: Record<string, string> = { waiting: "Waiting for driver", trip: "Trip open", released: "Taken back" };

function AwardRow({ load, award: a, canWrite }: { load: Load; award: LoadAward; canWrite: boolean }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const late = driverLate(a);
  const release = useChange(
    load.id,
    () =>
      unwrap(api.POST("/api/v1/loads/{load_id}/awards/{award_id}/release", { params: { path: { load_id: load.id, award_id: a.id } }, body: { reason: reason.trim() || null } })),
    () => setAsking(false),
  );
  return (
    <li className={cx("space-y-2 py-3 first:pt-0 last:pb-0", a.status === "released" && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{a.transporter}</span>
        <span className="text-sm tabular-nums">{rateText(a.rate, load.basis)}</span>
        <LoadBadge state={late ? "expired" : a.status}>{late ? "Driver not named in time" : (AWARD_TEXT[a.status] ?? a.status)}</LoadBadge>
        {a.trip_id != null && (
          <Link to={`/trips/${a.trip_id}`} className="ml-auto">
            <Button tone="ghost">See trip</Button>
          </Link>
        )}
      </div>
      <p className="text-xs text-muted">
        {a.status === "trip" && [a.vehicle_no, a.driver].filter(Boolean).join(" · ")}
        {a.status === "waiting" && `Driver and vehicle by ${dateTime(a.assign_by)} (${timeLeft(a.assign_by)})`}
        {a.status === "released" && (a.release_reason ? declineOr(a.release_reason) : "Driver not named in time")}
        {a.reason && ` · Chosen because: ${a.reason}`}
      </p>
      {canWrite && a.status === "waiting" && (
        <>
          {late ? (
            <ConfirmButton label="Take back and choose another" confirm="Yes, take it back" pending={release.isPending} onConfirm={() => release.mutate(undefined)} />
          ) : (
            <Button tone="ghost" onClick={() => setAsking((x) => !x)} aria-expanded={asking}>Take back</Button>
          )}
          <Reveal open={asking && !late}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                release.mutate(undefined);
              }}
            >
              <Box>
                <Field label="Why?" hint="They still have time to name a driver. Transporters never see this.">
                  <Input required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <Button type="submit" tone="danger" disabled={release.isPending}>Take it back</Button>
              </Box>
            </form>
          </Reveal>
          <ErrorNote error={loadError(release.error)} />
        </>
      )}
    </li>
  );
}

const declineOr = (reason: string) => {
  const known = declineText(reason);
  return known === "Declined" ? reason : `Given back: ${known.toLowerCase()}`;
};

// ── while it is open ────────────────────────────────────────────────────────

function MoreCard({ load }: { load: Load }) {
  const [until, setUntil] = useState(() => localInput(new Date(load.quote_by)));
  const ask = useChange(load.id, (t: NonNullable<Picked>) => unwrap(api.POST("/api/v1/loads/{load_id}/ask", { params: at(load.id), body: { transporter_ids: [t.id] } })));
  const change = useChange(load.id, (body: { quote_by?: string; open_to_all?: boolean }) => unwrap(api.PATCH("/api/v1/loads/{load_id}", { params: at(load.id), body })));
  return (
    <Card title="Need more rates?">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="block text-sm font-medium">Ask another transporter</span>
          <TransporterPicker value={null} onChange={(t) => t && ask.mutate(t)} />
          {ask.isSuccess && ask.variables && <span className="block text-xs text-muted">{ask.variables.name} is asked.</span>}
        </div>
        <form
          className="space-y-1"
          onSubmit={(e) => {
            e.preventDefault();
            change.mutate({ quote_by: toIso(until) });
          }}
        >
          <label className="block text-sm font-medium" htmlFor="quote-by">Last time to give a rate</label>
          <div className="flex gap-2">
            <Input id="quote-by" required type="datetime-local" max={localInput(new Date(load.loading_at))} value={until} onChange={(e) => setUntil(e.target.value)} />
            <Button type="submit" tone="ghost" disabled={change.isPending}>Save</Button>
          </div>
        </form>
        <div className="sm:col-span-2">
          <Switch on={load.open_to_all} disabled={change.isPending} onChange={(on) => change.mutate({ open_to_all: on })} label="Open to all my transporters" />
        </div>
      </div>
      <ErrorNote error={loadError(ask.error ?? change.error)} />
    </Card>
  );
}

function CancelCard({ load }: { load: Load }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const cancel = useChange(load.id, () => unwrap(api.POST("/api/v1/loads/{load_id}/cancel", { params: at(load.id), body: { reason: reason.trim() || null } })));
  return (
    <div className="space-y-2">
      <Button tone="ghost" onClick={() => setOpen((x) => !x)} aria-expanded={open}>Cancel this load</Button>
      <Reveal open={open}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cancel.mutate(undefined);
          }}
        >
          <Box>
            <Field label="Reason" hint="Optional. Trips already open stay open.">
              <Input maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <ErrorNote error={loadError(cancel.error)} />
            <Button type="submit" tone="danger" disabled={cancel.isPending}>Cancel the load</Button>
          </Box>
        </form>
      </Reveal>
    </div>
  );
}

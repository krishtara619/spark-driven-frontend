import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Search, UserPlus, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { Button, Card, cx, EmptyState, ErrorNote, Field, Input, Pager, Reveal, rowIn, Segmented, SkeletonRows } from "../../components/ui";
import { api, type Driver, type DriverInvited, type Invite, unwrap } from "../../lib/api";
import { cleanNumber } from "../../lib/drivers";
import { timeAgo } from "../../lib/format";
import { transporterError } from "../../lib/transporter";
import { useTransporterMe } from "../../lib/transporterAuth";
import { DriverStatus, InviteCodeCard, PresenceDot } from "../drivers/DriverBits";

const PAGE_SIZE = 25;
const KEY = "own-drivers";
const STATUSES = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "invited", label: "Invited" },
  { value: "disabled", label: "Disabled" },
];
const vehicle = (text: string) => text.trim().toUpperCase().replace(/\s+/g, "") || null;
const sharing = (d: Driver) => d.tracking !== "off";

const closeButton = (onClose: () => void) => (
  <button type="button" className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink" aria-label="Close" onClick={onClose}>
    <X className="size-4" />
  </button>
);

/** A transporter's own drivers. List state lives in the URL, like the company's lists. */
export function TransporterDrivers() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const [text, setText] = useState(q);
  const [inviting, setInviting] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  const set = (next: Record<string, string | number>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === "" || v === 1) merged.delete(k);
      else merged.set(k, String(v));
    }
    if (!("page" in next)) merged.delete("page");
    setParams(merged, { replace: true });
  };

  useEffect(() => {
    const id = setTimeout(() => text !== q && set({ q: text.trim() }), 300);
    return () => clearTimeout(id);
  });

  const drivers = useQuery({
    queryKey: [KEY, { status, q, page }],
    queryFn: () =>
      unwrap(api.GET("/api/v1/transporter/drivers", { params: { query: { status: status || undefined, q: q || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const rows = drivers.data?.items ?? [];
  const opened = rows.find((d) => d.id === openId) ?? null;

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-bold">My drivers</h1>
        {!inviting && (
          <Button onClick={() => setInviting(true)}>
            <UserPlus className="size-4" />
            Invite driver
          </Button>
        )}
      </div>

      <Reveal open={inviting}>
        <InviteOwnDriver onClose={() => setInviting(false)} />
      </Reveal>
      <Reveal open={opened !== null}>{opened && <DriverPanel key={opened.id} driver={opened} onClose={() => setOpenId(null)} />}</Reveal>

      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="Name, number or vehicle" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search drivers" />
          </div>
          <Segmented label="Status" size="sm" value={status} options={STATUSES} onChange={(v) => set({ status: v })} />
        </div>

        <div className="mt-4">
          <ErrorNote error={drivers.error} />
          {drivers.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            q || status ? (
              <EmptyState animation="radar" title="No drivers match" hint="Try another search or filter." />
            ) : (
              <EmptyState animation="truck" title="No drivers yet" hint="Invite your first driver. They join with a code in the Spark app." />
            )
          ) : (
            <ul className={cx("divide-y divide-line", drivers.isPlaceholderData && "opacity-60")}>
              {rows.map((d, i) => (
                <li key={d.id} style={rowIn(i)} className="row-in">
                  <button
                    type="button"
                    className={cx("flex w-full items-center gap-3 rounded-lg px-1 py-3 text-left transition-colors hover:bg-surface", d.id === openId && "bg-surface")}
                    aria-expanded={d.id === openId}
                    onClick={() => setOpenId(d.id === openId ? null : d.id)}
                  >
                    <PresenceDot driver={d} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{d.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {[d.number, d.vehicle_no].filter(Boolean).join(" · ")} · seen {timeAgo(d.last_location?.at)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <DriverStatus status={d.status} />
                      <span className={cx("text-xs font-medium", sharing(d) ? "text-emerald-700 dark:text-emerald-400" : "text-muted")}>
                        sharing {sharing(d) ? "on" : "off"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {drivers.data && <Pager page={page} pageSize={PAGE_SIZE} total={drivers.data.total} onPage={(p) => set({ page: p })} />}
        </div>
      </Card>
    </div>
  );
}

/** Everything he may change on one driver: the sharing switch, name and vehicle, a new invite code. */
function DriverPanel({ driver: d, onClose }: { driver: Driver; onClose: () => void }) {
  const qc = useQueryClient();
  const company = useTransporterMe().data?.company ?? "Your transporter";
  const at = { params: { path: { driver_id: d.id } } };
  const [f, setF] = useState({ name: d.name, vehicle_no: d.vehicle_no ?? "" });
  const [invite, setInvite] = useState<Invite | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: [KEY] });
  const update = useMutation({
    mutationFn: (body: { name?: string; vehicle_no?: string | null; tracking?: "auto" | "off" }) =>
      unwrap(api.PATCH("/api/v1/transporter/drivers/{driver_id}", { ...at, body })),
    onSuccess: refresh,
  });
  const reinvite = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/transporter/drivers/{driver_id}/invite", at)),
    onSuccess: setInvite,
  });
  const dirty = f.name.trim() !== d.name || (vehicle(f.vehicle_no) ?? "") !== (d.vehicle_no ?? "");
  const save = (e: FormEvent) => {
    e.preventDefault();
    update.mutate({ name: f.name.trim(), vehicle_no: vehicle(f.vehicle_no) });
  };
  return (
    <Card title={d.name} actions={closeButton(onClose)}>
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="space-y-2">
          <p className="text-xs font-medium text-muted uppercase">Location sharing</p>
          <div className="flex rounded-lg border border-line p-0.5" role="radiogroup" aria-label="Location sharing">
            {(["on", "off"] as const).map((v) => {
              const active = sharing(d) === (v === "on");
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={update.isPending}
                  onClick={() => !active && update.mutate({ tracking: v === "on" ? "auto" : "off" })}
                  className={cx("flex-1 rounded-md px-3 py-1.5 text-sm font-medium capitalize", active ? "bg-surface" : "text-muted")}
                >
                  {v}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted">
            {sharing(d)
              ? "On: the phone shares during trips, and when the driver taps “Free for load”."
              : "Off: the phone never shares, not even on a trip. The last location is deleted."}{" "}
            Sharing also needs the driver's own consent in the app.
          </p>
        </section>

        <form onSubmit={save} className="space-y-3">
          <Field label="Name">
            <Input required maxLength={120} value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} />
          </Field>
          <Field label="Vehicle number">
            <Input maxLength={40} placeholder="HR55AB1234" value={f.vehicle_no} onChange={(e) => setF((s) => ({ ...s, vehicle_no: e.target.value }))} />
          </Field>
          <Button type="submit" tone="ghost" disabled={!dirty || update.isPending}>
            Save
          </Button>
        </form>

        {d.status !== "disabled" && (
          <section className="space-y-3">
            <p className="text-xs font-medium text-muted uppercase">{d.status === "invited" ? "Invite" : "New phone"}</p>
            {invite ? (
              <InviteCodeCard number={d.number} code={invite.invite_code} expiresAt={invite.invite_expires_at} company={company} />
            ) : (
              <p className="text-sm text-muted">
                {d.status === "invited" ? "Lost the code? A new one replaces the old one at once." : "For a new or reset phone. Signing in with the new code signs the old phone out."}
              </p>
            )}
            <Button tone="ghost" onClick={() => reinvite.mutate()} disabled={reinvite.isPending}>
              <KeyRound className="size-4" />
              New invite code
            </Button>
          </section>
        )}
      </div>
      <div className="mt-3">
        <ErrorNote error={transporterError(update.error ?? reinvite.error)} />
      </div>
    </Card>
  );
}

const EMPTY = { number: "", name: "", vehicle_no: "" };

function InviteOwnDriver({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState<DriverInvited | null>(null);
  const qc = useQueryClient();
  const company = useTransporterMe().data?.company ?? "Your transporter";
  const on = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const invite = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/v1/transporter/drivers", { body: { number: cleanNumber(f.number), name: f.name.trim(), vehicle_no: vehicle(f.vehicle_no) } })),
    onSuccess: (d) => {
      setDone(d);
      void qc.invalidateQueries({ queryKey: [KEY] });
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    invite.mutate();
  };

  if (done) {
    return (
      <Card title={`${done.name} invited`} actions={closeButton(onClose)}>
        <div className="space-y-3">
          <InviteCodeCard number={done.number} code={done.invite_code} expiresAt={done.invite_expires_at} company={company} />
          <Button
            tone="ghost"
            onClick={() => {
              setDone(null);
              setF(EMPTY);
              invite.reset();
            }}
          >
            Invite another
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={submit}>
      <Card title="Invite a driver" actions={closeButton(onClose)}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Driver mobile" hint="The one-time login code goes to this number">
            <Input required type="tel" inputMode="tel" pattern="\+?[0-9 \-]{10,16}" value={f.number} onChange={on("number")} autoFocus />
          </Field>
          <Field label="Name">
            <Input required maxLength={120} value={f.name} onChange={on("name")} />
          </Field>
          <Field label="Vehicle number" hint="Optional">
            <Input maxLength={40} placeholder="HR55AB1234" value={f.vehicle_no} onChange={on("vehicle_no")} />
          </Field>
        </div>
        <div className="mt-4 space-y-3">
          <ErrorNote error={transporterError(invite.error)} />
          <div className="flex justify-end gap-2">
            <Button type="button" tone="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={invite.isPending}>
              {invite.isPending ? "Inviting…" : "Create invite"}
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}

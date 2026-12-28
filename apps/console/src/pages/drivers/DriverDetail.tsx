import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, KeyRound, Truck } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { type Picked, TransporterPicker } from "../../components/TransporterPicker";
import { Button, Card, ConfirmButton, cx, ErrorNote, Field, Input, MobileInput, Skeleton, SkeletonLines, VehicleInput } from "../../components/ui";
import { api, type Driver, type Invite, isStatus, unwrap } from "../../lib/api";
import { useCan } from "../../lib/auth";
import { cleanNumber, driverRefused, presence } from "../../lib/drivers";
import { dateTime, timeAgo } from "../../lib/format";
import { DriverStatus, FreeBadge, InviteCode, PresenceDot } from "./DriverBits";

type Patch = { number?: string; name?: string; vehicle_no?: string | null; transporter_id?: number | null; tracking?: "auto" | "always" | "off"; status?: "active" | "disabled" };

const TRACKING = [
  { value: "auto", label: "Auto", hint: "Shares when the driver taps “Free for load”, and during trips." },
  { value: "always", label: "Always", hint: "Shares every 10 minutes whenever the driver has consented, even without a trip." },
  { value: "off", label: "Off", hint: "Never shares, not even on a trip. The phone stops at its next check-in, and the last location is deleted." },
] as const;

export function DriverDetail() {
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const canWrite = useCan("drivers:write");
  const canOpenTrip = useCan("trips:write");
  const [invite, setInvite] = useState<Invite | null>(null);
  const driver = useQuery({
    queryKey: ["driver", id],
    queryFn: () => unwrap(api.GET("/api/v1/drivers/{driver_id}", { params: { path: { driver_id: id } } })),
    refetchInterval: 60_000,
  });
  const update = useMutation({
    mutationFn: (body: Patch) => unwrap(api.PATCH("/api/v1/drivers/{driver_id}", { params: { path: { driver_id: id } }, body })),
    onSuccess: (d) => {
      qc.setQueryData(["driver", id], d);
      void qc.invalidateQueries({ queryKey: ["drivers"] });
    },
  });
  const reinvite = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/drivers/{driver_id}/invite", { params: { path: { driver_id: id } } })),
    onSuccess: setInvite,
  });

  if (driver.isPending) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-7 w-56" />
        <Card>
          <SkeletonLines lines={5} />
        </Card>
      </div>
    );
  }
  if (driver.isError) return <ErrorNote error={isStatus(driver.error, 404) ? new Error("Driver not found") : driver.error} />;
  const d = driver.data;
  const loc = d.last_location;

  return (
    <div className="stagger mx-auto max-w-4xl space-y-4">
      <Link to="/drivers" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        Drivers
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <PresenceDot driver={d} />
        <h1 className="text-xl font-bold">{d.name}</h1>
        <DriverStatus status={d.status} />
        <FreeBadge free={d.available} />
        <span className="text-sm text-muted">{d.number}</span>
        {canOpenTrip && d.status !== "disabled" && (
          <Link to={`/trips/new?driver=${d.id}`} className="ml-auto">
            <Button>
              <Truck className="size-4" />
              New trip
            </Button>
          </Link>
        )}
      </div>
      {update.error && <ErrorNote error={new Error(isStatus(update.error, 409) ? "Another driver already has this number." : driverRefused(update.error))} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Phone and consent">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">App</dt>
            <dd>{d.status === "invited" ? "Not signed in yet" : d.status === "active" ? "Signed in" : "Disabled"}</dd>
            <dt className="text-muted">Consent</dt>
            <dd>{d.consent_until ? `Given, valid until ${dateTime(d.consent_until)}` : "Not given"}</dd>
            <dt className="text-muted">Free for load</dt>
            <dd>{d.available ? "Yes" : "No"}</dd>
            <dt className="text-muted">Last location</dt>
            <dd>
              {loc ? (
                <a className="text-brand underline-offset-2 hover:underline" target="_blank" rel="noreferrer noopener" href={`https://www.google.com/maps?q=${loc.lat},${loc.lon}`}>
                  {timeAgo(loc.at)}
                  {presence(d) === "stale" && " (old)"}
                </a>
              ) : (
                "None"
              )}
            </dd>
            <dt className="text-muted">Invited</dt>
            <dd>{dateTime(d.created_at)}</dd>
          </dl>
        </Card>

        <Card title="Location sharing">
          <div className="space-y-3">
            <div className="flex rounded-lg border border-line p-0.5" role="radiogroup" aria-label="Location sharing">
              {TRACKING.map((t) => (
                <button
                  key={t.value}
                  role="radio"
                  aria-checked={d.tracking === t.value}
                  disabled={!canWrite || update.isPending}
                  onClick={() => d.tracking !== t.value && update.mutate({ tracking: t.value })}
                  className={cx("flex-1 rounded-md px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed", d.tracking === t.value ? "bg-surface" : "text-muted")}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted">{TRACKING.find((t) => t.value === d.tracking)?.hint}</p>
            <p className="text-xs text-muted">Sharing also needs the driver's own consent in the app, which the driver can withdraw at any time.</p>
          </div>
        </Card>

        {canWrite && <EditDetails driver={d} pending={update.isPending} onSave={(body) => update.mutate(body)} />}

        {canWrite && d.status !== "disabled" && (
          <Card title={d.status === "invited" ? "Invite" : "New phone"}>
            <div className="space-y-3">
              {invite ? (
                <InviteCode number={d.number} code={invite.invite_code} expiresAt={invite.invite_expires_at} />
              ) : (
                <p className="text-sm text-muted">
                  {d.status === "invited"
                    ? "Lost the code? A new one replaces the old one at once."
                    : "For a new or reset phone. Signing in with the new code signs the old phone out."}
                </p>
              )}
              {reinvite.error && <ErrorNote error={new Error(driverRefused(reinvite.error))} />}
              <Button tone="ghost" onClick={() => reinvite.mutate()} disabled={reinvite.isPending}>
                <KeyRound className="size-4" />
                New invite code
              </Button>
            </div>
          </Card>
        )}
      </div>

      {canWrite && (
        <Card title={d.status === "disabled" ? "Driver disabled" : "Disable driver"}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm text-muted">
              {d.status === "disabled"
                ? "Enabling lets the driver sign in again with a new invite code."
                : "Signs the phone out at once, cancels any invite and deletes the last location."}
            </p>
            {d.status === "disabled" ? (
              <Button tone="ghost" disabled={update.isPending} onClick={() => update.mutate({ status: "active" })}>
                Enable driver
              </Button>
            ) : (
              <ConfirmButton label="Disable driver" confirm="Confirm: disable" pending={update.isPending} onConfirm={() => update.mutate({ status: "disabled" })} />
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function EditDetails({ driver, pending, onSave }: { driver: Driver; pending: boolean; onSave: (body: Patch) => void }) {
  const initial = { number: driver.number, name: driver.name, vehicle_no: driver.vehicle_no ?? "" };
  const ownerOf = (d: Driver): Picked => (d.transporter_id ? { id: d.transporter_id, name: d.transporter_ref ?? `Transporter ${d.transporter_id}` } : null);
  const [f, setF] = useState(initial);
  const [owner, setOwner] = useState<Picked>(ownerOf(driver));
  useEffect(() => {
    setF({ number: driver.number, name: driver.name, vehicle_no: driver.vehicle_no ?? "" });
    setOwner(ownerOf(driver));
  }, [driver]);
  const on = (k: keyof typeof initial) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const moved = (owner?.id ?? null) !== (driver.transporter_id ?? null);
  const renumbered = cleanNumber(f.number) !== cleanNumber(initial.number);
  const dirty = f.name !== initial.name || f.vehicle_no !== initial.vehicle_no || moved || renumbered;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      name: f.name.trim(),
      vehicle_no: f.vehicle_no.trim().toUpperCase().replace(/\s+/g, "") || null,
      ...(moved ? { transporter_id: owner?.id ?? null } : {}),
      ...(renumbered ? { number: cleanNumber(f.number) } : {}),
    });
  };
  return (
    <form onSubmit={submit}>
      <Card title="Details">
        <div className="space-y-3">
          <Field label="Name">
            <Input required maxLength={120} value={f.name} onChange={on("name")} />
          </Field>
          <Field
            label="Mobile number"
            hint={
              !renumbered
                ? undefined
                : driver.status === "active"
                  ? "Saving signs his phone out. Give him a new invite code for the new number."
                  : "His invite code stays the same."
            }
          >
            <MobileInput required value={f.number} onChange={on("number")} />
          </Field>
          <Field label="Vehicle number">
            <VehicleInput value={f.vehicle_no} onChange={on("vehicle_no")} />
          </Field>
          <Field label="Transporter" hint={driver.transporter_ref && !driver.transporter_id ? `Noted earlier as “${driver.transporter_ref}”. Pick a registered transporter to give him access.` : undefined}>
            <TransporterPicker value={owner} onChange={setOwner} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={!dirty || pending}>
              Save
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}

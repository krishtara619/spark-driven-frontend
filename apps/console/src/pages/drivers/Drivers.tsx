import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Map, MapPin, Search, UserPlus, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import {
  type Picked,
  TransporterPicker,
} from "../../components/TransporterPicker";
import {
  Button,
  Card,
  cx,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  MobileInput,
  Pager,
  Reveal,
  rowIn,
  Segmented,
  SkeletonRows,
  VehicleInput,
} from "../../components/ui";
import { api, type DriverInvited, unwrap } from "../../lib/api";
import { useCan } from "../../lib/auth";
import {
  cleanNumber,
  driverRefused,
  existingDriverId,
} from "../../lib/drivers";
import { timeAgo } from "../../lib/format";
import { DriverStatus, FreeBadge, InviteCode, PresenceDot } from "./DriverBits";

const PAGE_SIZE = 25;
const STATUSES = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "invited", label: "Invited" },
  { value: "disabled", label: "Disabled" },
];

/** List state lives in the URL, like Trips: bookmarkable, shareable, survives Back. */
export function Drivers() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const free = params.get("free") === "1";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const [text, setText] = useState(q);
  const [inviting, setInviting] = useState(false);
  const canWrite = useCan("drivers:write");
  const nav = useNavigate();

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
    queryKey: ["drivers", { status, free, q, page }],
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/drivers", {
          params: {
            query: {
              status: status || undefined,
              available: free || undefined,
              q: q || undefined,
              page,
              page_size: PAGE_SIZE,
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const rows = drivers.data?.items ?? [];

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-bold">Drivers</h1>
        <Link to="/drivers/nearby?all=1&free=0">
          <Button tone="ghost">
            <Map className="size-4" />
            All on map
          </Button>
        </Link>
        <Link to="/drivers/nearby">
          <Button tone="ghost">
            <MapPin className="size-4" />
            Find nearby
          </Button>
        </Link>
        {canWrite && !inviting && (
          <Button onClick={() => setInviting(true)}>
            <UserPlus className="size-4" />
            Invite driver
          </Button>
        )}
      </div>

      <Reveal open={inviting}>
        <InviteDriver onClose={() => setInviting(false)} />
      </Reveal>

      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input
              className="pl-9"
              placeholder="Name, number, vehicle or transporter"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Search drivers"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="Status"
              size="sm"
              value={status}
              options={STATUSES}
              onChange={(v) => set({ status: v })}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={free}
                onChange={(e) => set({ free: e.target.checked ? "1" : "" })}
              />
              Free for load
            </label>
          </div>
        </div>

        <div className="mt-4">
          <ErrorNote error={drivers.error} />
          {drivers.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            q || status || free ? (
              <EmptyState
                animation="radar"
                title="No drivers match"
                hint="Try another search or filter."
              />
            ) : (
              <EmptyState
                animation="truck"
                title="No drivers yet"
                hint="Invite your first driver. They join with a code in the Spark app."
              />
            )
          ) : (
            <>
              <table className="hidden w-full text-sm md:table">
                <thead className="text-left text-xs text-muted uppercase">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-3 font-medium">Driver</th>
                    <th className="py-2 pr-3 font-medium">Vehicle</th>
                    <th className="py-2 pr-3 font-medium">Transporter</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Last seen</th>
                  </tr>
                </thead>
                <tbody
                  className={cx(drivers.isPlaceholderData && "opacity-60")}
                >
                  {rows.map((d, i) => (
                    <tr
                      key={d.id}
                      style={rowIn(i)}
                      className="row-in cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-surface"
                      onClick={() => nav(`/drivers/${d.id}`)}
                    >
                      <td className="py-2.5 pr-3">
                        <span className="flex items-center gap-2">
                          <PresenceDot driver={d} />
                          <span>
                            <Link
                              to={`/drivers/${d.id}`}
                              className="block font-semibold"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {d.name}
                            </Link>
                            <span className="block text-xs text-muted">
                              {d.number}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">{d.vehicle_no ?? "–"}</td>
                      <td className="py-2.5 pr-3 text-muted">
                        {d.transporter_ref ?? "–"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="flex flex-wrap gap-1">
                          <DriverStatus status={d.status} />
                          <FreeBadge free={d.available} />
                        </span>
                      </td>
                      <td className="py-2.5">{timeAgo(d.last_location?.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <ul
                className={cx(
                  "divide-y divide-line md:hidden",
                  drivers.isPlaceholderData && "opacity-60",
                )}
              >
                {rows.map((d, i) => (
                  <li key={d.id} style={rowIn(i)} className="row-in">
                    <Link
                      to={`/drivers/${d.id}`}
                      className="flex items-center gap-3 py-3 transition-colors active:bg-surface"
                    >
                      <PresenceDot driver={d} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{d.name}</span>
                        <span className="block truncate text-xs text-muted">
                          {[d.vehicle_no, d.transporter_ref]
                            .filter(Boolean)
                            .join(" · ") || d.number}{" "}
                          · seen {timeAgo(d.last_location?.at)}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <DriverStatus status={d.status} />
                        <FreeBadge free={d.available} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {drivers.data && (
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              total={drivers.data.total}
              onPage={(p) => set({ page: p })}
            />
          )}
        </div>
      </Card>
    </div>
  );
}

const EMPTY = { number: "", name: "", vehicle_no: "" };

function InviteDriver({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [owner, setOwner] = useState<Picked>(null);
  const [done, setDone] = useState<DriverInvited | null>(null);
  const qc = useQueryClient();
  const on = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setF((s) => ({ ...s, [k]: e.target.value }));
  const invite = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/drivers", {
          body: {
            number: cleanNumber(f.number),
            name: f.name.trim(),
            vehicle_no:
              f.vehicle_no.trim().toUpperCase().replace(/\s+/g, "") || null,
            transporter_id: owner?.id ?? null,
          },
        }),
      ),
    onSuccess: (d) => {
      setDone(d);
      void qc.invalidateQueries({ queryKey: ["drivers"] });
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    invite.mutate();
  };
  const existing = existingDriverId(invite.error);
  const close = (
    <button
      type="button"
      className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink"
      aria-label="Close"
      onClick={onClose}
    >
      <X className="size-4" />
    </button>
  );

  if (done) {
    return (
      <Card title={`${done.name} invited`} actions={close}>
        <div className="space-y-3">
          <InviteCode
            number={done.number}
            code={done.invite_code}
            expiresAt={done.invite_expires_at}
          />
          <div className="flex flex-wrap gap-2">
            <Link to={`/drivers/${done.id}`}>
              <Button tone="ghost">Open driver</Button>
            </Link>
            <Button
              tone="ghost"
              onClick={() => {
                setDone(null);
                setF(EMPTY);
                setOwner(null);
                invite.reset();
              }}
            >
              Invite another
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={submit}>
      <Card title="Invite a driver" actions={close}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Driver mobile"
            hint="The number of the phone the driver will use"
          >
            <MobileInput
              required
              value={f.number}
              onChange={on("number")}
              autoFocus
            />
          </Field>
          <Field label="Name">
            <Input
              required
              maxLength={120}
              value={f.name}
              onChange={on("name")}
            />
          </Field>
          <Field
            label="Vehicle number"
            hint="Optional: the truck the driver usually drives"
          >
            <VehicleInput value={f.vehicle_no} onChange={on("vehicle_no")} />
          </Field>
          <Field
            label="Transporter"
            hint="Optional: he then sees this driver when he signs in"
          >
            <TransporterPicker value={owner} onChange={setOwner} />
          </Field>
        </div>
        <div className="mt-4 space-y-3">
          {invite.error && (
            <ErrorNote error={new Error(driverRefused(invite.error))} />
          )}
          {existing !== null && (
            <Link
              to={`/drivers/${existing}`}
              className="text-sm text-brand underline-offset-2 hover:underline"
            >
              Open the existing driver
            </Link>
          )}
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

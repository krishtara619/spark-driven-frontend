import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ArrowLeft, Check, Copy, Eye, KeyRound, ScrollText, ShieldCheck, Truck, UserPlus, Users as UsersIcon } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Button, Card, ConfirmButton, cx, ErrorNote, Field, Input, PasswordInput, Pager, Select, SkeletonLines, Switch } from "../../components/ui";
import { api, isStatus, type NewApiKey, type Tenant, unwrap } from "../../lib/api";
import { useMe, useView } from "../../lib/auth";
import { dateTime, timeAgo } from "../../lib/format";
import { teamError } from "../../lib/team";
import { initials, type PingMood, pingPulse, share } from "../../lib/tenantView";
import { TenantWhatsApp } from "./TenantWhatsApp";

const SCOPES = ["trips:read", "trips:write", "drivers:read", "drivers:write", "consent:read", "consent:write", "webhooks:manage"] as const;
const ROLES = ["owner", "operator", "viewer"] as const;
const PAGE_SIZE = 10;
const n = (v: number) => v.toLocaleString();
const since = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const MOOD: Record<PingMood, string> = {
  none: "No pings yet",
  busier: "Busier than usual",
  quieter: "Quieter than usual",
  usual: "About as usual",
};
const ROLE_TONE: Record<string, string> = {
  owner: "bg-brand/10 text-brand",
  operator: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  viewer: "bg-surface text-muted",
};

export function AdminTenant() {
  const id = Number(useParams().id);
  const tenant = useQuery({
    queryKey: ["admin", "tenant", id],
    queryFn: () => unwrap(api.GET("/api/v1/tenants/{tenant_id}", { params: { path: { tenant_id: id } } })),
  });
  const usage = useQuery({
    queryKey: ["admin", "tenant", id, "usage"],
    queryFn: () => unwrap(api.GET("/api/v1/tenants/{tenant_id}/usage", { params: { path: { tenant_id: id } } })),
    refetchInterval: 60_000,
  });

  if (tenant.isPending) {
    return (
      <Card>
        <SkeletonLines lines={5} />
      </Card>
    );
  }
  if (tenant.isError) return <ErrorNote error={isStatus(tenant.error, 404) ? new Error("Tenant not found") : tenant.error} />;
  const t = tenant.data;
  const u = usage.data;

  return (
    <div className="stagger space-y-4">
      <Link to="/admin/tenants" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" />
        Tenants
      </Link>
      <Hero tenant={t} />

      <div className="grid gap-3 md:grid-cols-3">
        <Tile icon={<Truck className="size-4" />} title="Trips">
          {u ? <TripsFigure open={u.trips_open} total={u.trips_total} /> : <SkeletonLines lines={2} />}
        </Tile>
        <Tile icon={<Activity className="size-4" />} title="Location pings">
          {u ? <PingsFigure last24h={u.pings_24h} last30d={u.pings_30d} /> : <SkeletonLines lines={2} />}
        </Tile>
        <Tile icon={<ShieldCheck className="size-4" />} title="Access">
          {u ? <AccessFigure keys={u.active_keys} users={u.console_users} /> : <SkeletonLines lines={2} />}
        </Tile>
      </div>

      <Settings tenant={t} />
      <TenantWhatsApp tenantId={t.id} />
      <div className="grid gap-4 xl:grid-cols-2">
        <ApiKeys tenantId={t.id} />
        <Users tenantId={t.id} />
      </div>
    </div>
  );
}

/** The tenant's name card: teal while it is live, grey once it is switched off, so the state is seen before it is read. */
function Hero({ tenant: t }: { tenant: Tenant }) {
  const me = useMe().data;
  const view = useView();
  const nav = useNavigate();
  const pill =
    "inline-flex min-h-10 items-center gap-2 rounded-lg bg-white/15 px-4 text-sm font-semibold ring-1 ring-white/25 transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <section
      className={cx(
        "relative overflow-hidden rounded-2xl bg-linear-to-br p-5 text-white shadow-card sm:p-6",
        t.is_active ? "from-teal-600 to-brand-strong" : "from-slate-500 to-slate-700",
      )}
    >
      <svg aria-hidden viewBox="0 0 600 160" preserveAspectRatio="xMaxYMid slice" className="pointer-events-none absolute inset-0 size-full opacity-25">
        <path d="M-20 130 C 120 130, 150 40, 290 60 S 470 150, 620 30" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
        <circle cx="290" cy="60" r="5" fill="currentColor" />
        <circle cx="290" cy="60" r="13" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="520" cy="92" r="4" fill="currentColor" />
      </svg>
      <div className="relative flex flex-wrap items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15 text-xl font-bold tracking-wide ring-1 ring-white/30">{initials(t.name)}</span>
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight break-words">{t.name}</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/25">
              <span className={cx("size-1.5 rounded-full", t.is_active ? "animate-pulse bg-emerald-300" : "bg-white/60")} />
              {t.is_active ? "Live" : "Switched off"}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-white/80">
            <span className="font-mono">{t.slug}</span>
            <span>Tenant #{t.id}</span>
            <span>Since {since(t.created_at)}</span>
          </p>
        </div>
        {me && me.tenant_id !== t.id && (
          <button className={cx(pill, "disabled:opacity-60")} disabled={view.isPending} onClick={() => view.mutate(t.id, { onSuccess: () => nav("/trips") })}>
            <Eye className="size-4" />
            View this company's data
          </button>
        )}
        <Link to={`/admin/audit?tenant_id=${t.id}`} className={pill}>
          <ScrollText className="size-4" />
          Audit log
        </Link>
      </div>
    </section>
  );
}

function Tile({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-4 shadow-card transition duration-200 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift">
      <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
        <span className="grid size-7 place-items-center rounded-lg bg-brand/10 text-brand">{icon}</span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

const RING = 2 * Math.PI * 26;

function TripsFigure({ open, total }: { open: number; total: number }) {
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 64 64" className="size-16 shrink-0 -rotate-90" role="img" aria-label={`${n(open)} of ${n(total)} trips are open`}>
        <circle cx="32" cy="32" r="26" fill="none" strokeWidth="7" className="stroke-line" />
        <circle cx="32" cy="32" r="26" fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-brand transition-[stroke-dashoffset] duration-700 ease-out-soft" strokeDasharray={RING} strokeDashoffset={RING * (1 - share(open, total))} />
      </svg>
      <div className="min-w-0">
        <p className="text-3xl leading-none font-bold tabular-nums">
          {n(open)} <span className="text-sm font-medium text-muted">open now</span>
        </p>
        <p className="mt-1.5 text-sm text-muted tabular-nums">
          {n(total)} in all · {n(Math.max(0, total - open))} closed
        </p>
      </div>
    </div>
  );
}

function Bar({ label, value, length, strong }: { label: string; value: string; length: number; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-2 text-xs">
      <span className="text-muted">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-surface">
        <span className={cx("block h-full rounded-full transition-[width] duration-700 ease-out-soft", strong ? "bg-brand" : "bg-muted/50")} style={{ width: `${Math.round(length * 100)}%` }} />
      </span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function PingsFigure({ last24h, last30d }: { last24h: number; last30d: number }) {
  const pulse = pingPulse(last24h, last30d);
  return (
    <div>
      <p className="text-3xl leading-none font-bold tabular-nums">
        {n(last24h)} <span className="text-sm font-medium text-muted">in 24 h · {MOOD[pulse.mood]}</span>
      </p>
      <div className="mt-3 space-y-1.5">
        <Bar label="Last 24 hours" value={n(last24h)} length={pulse.today} strong />
        <Bar label="Daily average" value={n(pulse.average)} length={pulse.usual} />
      </div>
      <p className="mt-2 text-xs text-muted tabular-nums">{n(last30d)} in the last 30 days</p>
    </div>
  );
}

function AccessFigure({ keys, users }: { keys: number; users: number }) {
  return (
    <div>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dd className="text-3xl leading-none font-bold tabular-nums">{n(keys)}</dd>
          <dt className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <KeyRound className="size-3.5" />
            Active API keys
          </dt>
        </div>
        <div>
          <dd className="text-3xl leading-none font-bold tabular-nums">{n(users)}</dd>
          <dt className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <UsersIcon className="size-3.5" />
            Console users
          </dt>
        </div>
      </dl>
      {keys === 0 && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">No active key: no backend can call the API for this tenant.</p>}
    </div>
  );
}

function Settings({ tenant }: { tenant: Tenant }) {
  const qc = useQueryClient();
  const mine = useMe().data?.tenant_id === tenant.id;
  const [name, setName] = useState(tenant.name);
  const [limit, setLimit] = useState(tenant.rate_limit_per_min == null ? "" : String(tenant.rate_limit_per_min));
  const update = useMutation({
    mutationFn: (body: { name?: string; rate_limit_per_min?: number | null; is_active?: boolean; transporter_nearby?: boolean; whatsapp_self?: boolean; share_origin?: boolean }) =>
      unwrap(api.PATCH("/api/v1/tenants/{tenant_id}", { params: { path: { tenant_id: tenant.id } }, body })),
    onSuccess: (t) => {
      qc.setQueryData(["admin", "tenant", tenant.id], t);
      void qc.invalidateQueries({ queryKey: ["admin", "tenants"] });
    },
  });
  const save = (e: FormEvent) => {
    e.preventDefault();
    update.mutate({ name: name.trim(), rate_limit_per_min: limit === "" ? null : Number(limit) });
  };
  const dirty = name.trim() !== tenant.name || (limit === "" ? null : Number(limit)) !== (tenant.rate_limit_per_min ?? null);

  return (
    <Card
      title="Settings"
      actions={
        tenant.is_active ? (
          mine ? (
            <span className="text-xs text-muted">Your own tenant cannot be switched off here</span>
          ) : (
            <ConfirmButton label="Switch off" confirm="Confirm: lock out all keys, users, devices" pending={update.isPending} onConfirm={() => update.mutate({ is_active: false })} />
          )
        ) : (
          <Button onClick={() => update.mutate({ is_active: true })} disabled={update.isPending}>
            Switch on
          </Button>
        )
      }
    >
      <form onSubmit={save} className="grid items-end gap-4 sm:grid-cols-[1fr_14rem_auto]">
        <Field label="Name">
          <Input required maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Rate limit / min" hint="Empty = default, 0 = unlimited">
          <Input type="number" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} />
        </Field>
        <Button type="submit" disabled={!dirty || update.isPending}>
          Save
        </Button>
      </form>
      <div className="mt-4 border-t border-line pt-3">
        <Switch on={tenant.transporter_nearby ?? false} disabled={update.isPending} label="May find transporters nearby" onChange={(on) => update.mutate({ transporter_nearby: on })} />
        <p className="text-xs text-muted">Its owners can search for their own transporters near a point, and can let their own users do the same.</p>
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <Switch on={tenant.whatsapp_self ?? false} disabled={update.isPending} label="May connect its own WhatsApp" onChange={(on) => update.mutate({ whatsapp_self: on })} />
        <p className="text-xs text-muted">Its owners get a WhatsApp page to save, test and remove the company's sender. Off: only you can, below.</p>
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <Switch on={tenant.share_origin ?? false} disabled={update.isPending} label="Share links show the loading place" onChange={(on) => update.mutate({ share_origin: on })} />
        <p className="text-xs text-muted">A customer with a share link also sees where the truck loaded. Off: only the destination and the truck.</p>
      </div>
      <div className="mt-3">
        <ErrorNote error={update.error} />
      </div>
    </Card>
  );
}

function ApiKeys({ tenantId }: { tenantId: number }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<string[]>([...SCOPES]);
  const [fresh, setFresh] = useState<NewApiKey | null>(null);
  const [copied, setCopied] = useState(false);
  const key = ["admin", "tenant", tenantId, "keys"];
  const keys = useQuery({
    queryKey: [...key, page],
    queryFn: () => unwrap(api.GET("/api/v1/tenants/{tenant_id}/api-keys", { params: { path: { tenant_id: tenantId }, query: { page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["admin", "tenant", tenantId, "usage"] });
  };
  const issue = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/tenants/{tenant_id}/api-keys", { params: { path: { tenant_id: tenantId } }, body: { label: label.trim(), scopes } })),
    onSuccess: (k) => {
      setFresh(k);
      setLabel("");
      refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (keyId: number) => unwrap(api.DELETE("/api/v1/tenants/{tenant_id}/api-keys/{key_id}", { params: { path: { tenant_id: tenantId, key_id: keyId } } })),
    onSuccess: refresh,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    issue.mutate();
  };
  const toggle = (s: string) => setScopes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  return (
    <Card
      title={`API keys${keys.data ? ` (${keys.data.total})` : ""}`}
      actions={
        <a href="/api/partner/docs" target="_blank" rel="noreferrer" className="text-sm text-brand underline-offset-2 hover:underline">
          API guide for partners
        </a>
      }
    >
      {fresh && (
        <div className="mb-4 space-y-2 rounded-lg border border-amber-400/50 bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
          <p className="font-semibold">Copy this key now — it is never shown again.</p>
          <p className="font-mono text-xs break-all">{fresh.key}</p>
          <div className="flex gap-2">
            <Button
              tone="ghost"
              onClick={async () => {
                await navigator.clipboard.writeText(fresh.key);
                setCopied(true);
              }}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button tone="ghost" onClick={() => (setFresh(null), setCopied(false))}>
              Done
            </Button>
          </div>
        </div>
      )}
      <form onSubmit={submit} className="space-y-3 border-b border-line pb-4">
        <Field label="New key label">
          <Input required maxLength={80} placeholder="erp-production" value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1.5 text-sm font-medium">What the key may do</legend>
          {SCOPES.map((s) => {
            const on = scopes.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(s)}
                className={cx(
                  "inline-flex min-h-8 items-center gap-1 rounded-full border px-3 font-mono text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  on ? "border-brand/40 bg-brand/10 text-brand" : "border-line text-muted line-through hover:text-ink",
                )}
              >
                {on && <Check className="size-3" aria-hidden />}
                {s}
              </button>
            );
          })}
        </fieldset>
        <ErrorNote error={issue.error} />
        <Button type="submit" disabled={issue.isPending || scopes.length === 0}>
          <KeyRound className="size-4" />
          Issue key
        </Button>
      </form>
      <ErrorNote error={keys.error ?? revoke.error} />
      <ul className="divide-y divide-line">
        {keys.data?.items.map((k) => (
          <li key={k.id} className={cx("flex flex-wrap items-center gap-3 py-3", k.revoked_at && "opacity-60")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
              <KeyRound className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">
                {k.label} <span className="font-mono text-xs font-normal text-muted">{k.prefix}…</span>
              </span>
              <span className="mt-1 flex flex-wrap gap-1">
                {k.scopes.map((s) => (
                  <span key={s} className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                    {s}
                  </span>
                ))}
              </span>
              <span className="mt-1 block text-xs text-muted">used {timeAgo(k.last_used_at)}</span>
            </span>
            {k.revoked_at ? (
              <span className="text-xs text-muted">revoked {dateTime(k.revoked_at)}</span>
            ) : (
              <ConfirmButton label="Revoke" confirm="Confirm revoke" pending={revoke.isPending} onConfirm={() => revoke.mutate(k.id)} />
            )}
          </li>
        ))}
      </ul>
      {keys.data?.total === 0 && <p className="py-4 text-sm text-muted">No keys yet. A backend, such as the ERP, connects with a key issued here.</p>}
      {keys.data && keys.data.total > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={keys.data.total} onPage={setPage} />}
    </Card>
  );
}

const EMPTY_USER = { email: "", name: "", role: "operator" as (typeof ROLES)[number], password: "" };

function Users({ tenantId }: { tenantId: number }) {
  const qc = useQueryClient();
  const myId = useMe().data?.user_id;
  const [page, setPage] = useState(1);
  const [f, setF] = useState(EMPTY_USER);
  const key = ["admin", "tenant", tenantId, "users"];
  const users = useQuery({
    queryKey: [...key, page],
    queryFn: () => unwrap(api.GET("/api/v1/tenants/{tenant_id}/users", { params: { path: { tenant_id: tenantId }, query: { page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["admin", "tenant", tenantId, "usage"] });
  };
  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/tenants/{tenant_id}/users", { params: { path: { tenant_id: tenantId } }, body: { ...f, email: f.email.trim(), name: f.name.trim() } })),
    onSuccess: () => {
      setF(EMPTY_USER);
      refresh();
    },
  });
  const grant = useMutation({
    mutationFn: (v: { userId: number; allowed: boolean }) =>
      unwrap(api.PUT("/api/v1/tenants/{tenant_id}/users/{user_id}/transporter-nearby", { params: { path: { tenant_id: tenantId, user_id: v.userId } }, body: { allowed: v.allowed } })),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const deactivate = useMutation({
    mutationFn: (userId: number) => unwrap(api.DELETE("/api/v1/tenants/{tenant_id}/users/{user_id}", { params: { path: { tenant_id: tenantId, user_id: userId } } })),
    onSuccess: refresh,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <Card title={`Console users${users.data ? ` (${users.data.total})` : ""}`}>
      <form onSubmit={submit} className="grid gap-3 border-b border-line pb-4 sm:grid-cols-2">
        <Field label="Email">
          <Input required type="email" autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Name">
          <Input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Role">
          <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as typeof f.role })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Initial password" hint="12+ characters; share it privately">
          <PasswordInput required autoComplete="new-password" minLength={12} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
        <div className="space-y-2 sm:col-span-2">
          <ErrorNote error={create.error} />
          <Button type="submit" disabled={create.isPending}>
            <UserPlus className="size-4" />
            Add user
          </Button>
        </div>
      </form>
      <ErrorNote error={users.error ?? teamError(deactivate.error) ?? grant.error} />
      <ul className="divide-y divide-line">
        {users.data?.items.map((u) => (
          <li key={u.id} className={cx("flex flex-wrap items-center gap-3 py-3", !u.is_active && "opacity-60")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-linear-to-br from-teal-500 to-brand-strong text-xs font-bold text-white">{initials(u.name)}</span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 font-semibold">
                <span className="truncate">{u.name}</span>
                <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize", ROLE_TONE[u.role] ?? ROLE_TONE.viewer)}>{u.role}</span>
              </span>
              <span className="block truncate text-xs text-muted">
                {u.email} · last sign-in {timeAgo(u.last_login_at)}
              </span>
            </span>
            {u.is_active && (
              <Switch
                on={u.transporter_nearby === "platform"}
                disabled={grant.isPending}
                label={<span className="text-xs">Find transporters{u.transporter_nearby === "company" && <span className="text-muted"> · on by company</span>}</span>}
                onChange={(allowed) => grant.mutate({ userId: u.id, allowed })}
              />
            )}
            {!u.is_active ? (
              <span className="text-xs text-muted">deactivated</span>
            ) : u.id === myId ? (
              <span className="text-xs text-muted">you</span>
            ) : (
              <ConfirmButton label="Deactivate" confirm="Confirm" pending={deactivate.isPending} onConfirm={() => deactivate.mutate(u.id)} />
            )}
          </li>
        ))}
      </ul>
      {users.data && users.data.total > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={users.data.total} onPage={setPage} />}
    </Card>
  );
}

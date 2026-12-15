import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Copy, KeyRound, ScrollText, UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useParams } from "react-router";

import { Button, Card, ConfirmButton, ErrorNote, Field, Input, PasswordInput, Pager, Select, SkeletonLines, Stat } from "../../components/ui";
import { api, isStatus, type NewApiKey, type Tenant, unwrap } from "../../lib/api";
import { useMe } from "../../lib/auth";
import { teamError } from "../../lib/team";
import { dateTime, timeAgo } from "../../lib/format";
import { ActiveBadge } from "./AdminTenants";

const SCOPES = ["trips:read", "trips:write", "consent:read", "consent:write", "webhooks:manage"] as const;
const ROLES = ["owner", "operator", "viewer"] as const;
const PAGE_SIZE = 10;
const n = (v: number) => v.toLocaleString();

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
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">{t.name}</h1>
        <ActiveBadge active={t.is_active} />
        <span className="text-sm text-muted">
          {t.slug} · #{t.id}
        </span>
        <Link to={`/admin/audit?tenant_id=${t.id}`} className="ml-auto">
          <Button tone="ghost">
            <ScrollText className="size-4" />
            Audit log
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <Stat label="Open trips" value={u ? n(u.trips_open) : "–"} />
        <Stat label="All trips" value={u ? n(u.trips_total) : "–"} />
        <Stat label="Pings 24 h" value={u ? n(u.pings_24h) : "–"} />
        <Stat label="Pings 30 d" value={u ? n(u.pings_30d) : "–"} />
        <Stat label="Active keys" value={u ? n(u.active_keys) : "–"} />
        <Stat label="Console users" value={u ? n(u.console_users) : "–"} />
      </div>

      <Settings tenant={t} />
      <div className="grid gap-4 xl:grid-cols-2">
        <ApiKeys tenantId={t.id} />
        <Users tenantId={t.id} />
      </div>
    </div>
  );
}

function Settings({ tenant }: { tenant: Tenant }) {
  const qc = useQueryClient();
  const mine = useMe().data?.tenant_id === tenant.id;
  const [name, setName] = useState(tenant.name);
  const [limit, setLimit] = useState(tenant.rate_limit_per_min == null ? "" : String(tenant.rate_limit_per_min));
  const update = useMutation({
    mutationFn: (body: { name?: string; rate_limit_per_min?: number | null; is_active?: boolean }) =>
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
    <Card title={`API keys${keys.data ? ` (${keys.data.total})` : ""}`}>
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
        <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <legend className="sr-only">Scopes</legend>
          {SCOPES.map((s) => (
            <label key={s} className="flex items-center gap-1.5">
              <input type="checkbox" className="accent-brand" checked={scopes.includes(s)} onChange={() => toggle(s)} />
              {s}
            </label>
          ))}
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
          <li key={k.id} className="flex flex-wrap items-center gap-2 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {k.label} <span className="font-mono text-xs font-normal text-muted">{k.prefix}…</span>
              </span>
              <span className="block text-xs text-muted">
                {k.scopes.join(", ")} · used {timeAgo(k.last_used_at)}
              </span>
            </span>
            {k.revoked_at ? (
              <span className="text-xs text-muted">revoked {dateTime(k.revoked_at)}</span>
            ) : (
              <ConfirmButton label="Revoke" confirm="Confirm revoke" pending={revoke.isPending} onConfirm={() => revoke.mutate(k.id)} />
            )}
          </li>
        ))}
      </ul>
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
      <ErrorNote error={users.error ?? teamError(deactivate.error)} />
      <ul className="divide-y divide-line">
        {users.data?.items.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-2 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {u.name} <span className="text-xs font-normal text-muted">· {u.role}</span>
              </span>
              <span className="block truncate text-xs text-muted">
                {u.email} · last sign-in {timeAgo(u.last_login_at)}
              </span>
            </span>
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

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, Search, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { Button, Card, ConfirmButton, cx, EmptyState, ErrorNote, Field, Input, Pager, PasswordInput, Reveal, rowIn, Segmented, SkeletonRows, SuccessNote } from "../components/ui";
import { api, type Transporter, unwrap } from "../lib/api";
import { useCan, useMe } from "../lib/auth";
import { cleanNumber } from "../lib/drivers";
import { dateTime } from "../lib/format";
import { MIN_PASSWORD, passwordProblem } from "../lib/team";
import { transporterError } from "../lib/transporter";
import { DriverStatus } from "./drivers/DriverBits";

const PAGE_SIZE = 25;
const KEY = "transporters";
const STATUSES = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "disabled", label: "Disabled" },
];

const closeButton = (onClose: () => void) => (
  <button type="button" className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink" aria-label="Close" onClick={onClose}>
    <X className="size-4" />
  </button>
);

/** Transporters the company registered by phone number; each signs in himself and sees only his own drivers. */
export function Transporters() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const [text, setText] = useState(q);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const canWrite = useCan("drivers:write");
  const canFind = useMe().data?.transporter_nearby ?? false;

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

  const list = useQuery({
    queryKey: [KEY, { status, q, page }],
    queryFn: () => unwrap(api.GET("/api/v1/transporters", { params: { query: { status: status || undefined, q: q || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });
  const rows = list.data?.items ?? [];
  const opened = rows.find((t) => t.id === openId) ?? null;

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-bold">Transporters</h1>
        {canFind && (
          <Link to="/transporters/nearby">
            <Button tone="ghost">
              <MapPin className="size-4" />
              Find nearby
            </Button>
          </Link>
        )}
        {canWrite && !adding && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            Add transporter
          </Button>
        )}
      </div>

      <Reveal open={adding}>
        <AddTransporter onClose={() => setAdding(false)} />
      </Reveal>
      <Reveal open={opened !== null && canWrite}>{opened && <TransporterPanel key={opened.id} row={opened} onClose={() => setOpenId(null)} />}</Reveal>

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="Name or mobile number" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search transporters" />
          </div>
          <Segmented label="Status" size="sm" value={status} options={STATUSES} onChange={(v) => set({ status: v })} />
        </div>

        <div className="mt-4">
          <ErrorNote error={list.error} />
          {list.isPending ? (
            <SkeletonRows />
          ) : rows.length === 0 ? (
            q || status ? (
              <EmptyState animation="radar" title="No transporters match" hint="Try another search or filter." />
            ) : (
              <EmptyState animation="truck" title="No transporters yet" hint="Add a transporter by mobile number. He signs in with that number and sees only his own drivers and their trips." />
            )
          ) : (
            <ul className={cx("divide-y divide-line", list.isPlaceholderData && "opacity-60")}>
              {rows.map((t, i) => (
                <li key={t.id} style={rowIn(i)} className="row-in">
                  <button
                    type="button"
                    disabled={!canWrite}
                    className={cx("flex w-full items-center gap-3 rounded-lg px-1 py-3 text-left transition-colors enabled:hover:bg-surface", t.id === openId && "bg-surface")}
                    aria-expanded={t.id === openId}
                    onClick={() => setOpenId(t.id === openId ? null : t.id)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{t.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {t.number} · {t.drivers} {t.drivers === 1 ? "driver" : "drivers"} · {t.last_login_at ? `signed in ${dateTime(t.last_login_at)}` : "never signed in"}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <DriverStatus status={t.status} />
                      {!t.has_password && <span className="text-xs text-muted">no password</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list.data && <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={(p) => set({ page: p })} />}
        </div>
      </Card>
    </div>
  );
}

type Patch = { number?: string; name?: string; status?: "active" | "disabled"; password?: string };

function TransporterPanel({ row: t, onClose }: { row: Transporter; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(t.name);
  const [number, setNumber] = useState(t.number);
  const [password, setPassword] = useState("");
  const renumbered = cleanNumber(number) !== cleanNumber(t.number);
  const renamed = !!name.trim() && name.trim() !== t.name;
  const [saved, setSaved] = useState("");
  const update = useMutation({
    mutationFn: (body: Patch) => unwrap(api.PATCH("/api/v1/transporters/{transporter_id}", { params: { path: { transporter_id: t.id } }, body })),
    onSuccess: (out, body) => {
      if (body.number) setNumber(out.number);
      setSaved(body.password ? "Password set. He has been signed out everywhere." : body.number ? "Saved. He has been signed out; he signs in with the new number." : "Saved.");
      setPassword("");
      void qc.invalidateQueries({ queryKey: [KEY] });
      void qc.invalidateQueries({ queryKey: ["drivers"] });
    },
  });
  const go = (body: Patch) => {
    setSaved("");
    update.mutate(body);
  };
  const problem = passwordProblem(password);
  return (
    <Card title={t.name} actions={closeButton(onClose)}>
      <div className="grid gap-5 lg:grid-cols-3">
        <form
          className="space-y-3"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            go({ ...(renamed ? { name: name.trim() } : {}), ...(renumbered ? { number: cleanNumber(number) } : {}) });
          }}
        >
          <Field label="Name" hint="Also shown on his drivers">
            <Input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Mobile number" hint={renumbered ? "Saving signs him out; he signs in with the new number." : "He signs in with this number"}>
            <Input required type="tel" inputMode="tel" pattern="\+?[0-9 \-]{10,16}" value={number} onChange={(e) => setNumber(e.target.value)} />
          </Field>
          <Button type="submit" tone="ghost" disabled={update.isPending || !name.trim() || !(renamed || renumbered)}>
            Save
          </Button>
        </form>

        <form
          className="space-y-3"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            go({ password });
          }}
        >
          <Field label={t.has_password ? "New password" : "Password"} hint={problem ?? `At least ${MIN_PASSWORD} characters. Tell it to him yourself; it is not sent anywhere.`}>
            <PasswordInput minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" tone="ghost" disabled={update.isPending || !password || !!problem}>
            Set password
          </Button>
        </form>

        <section className="space-y-3">
          <p className="text-sm text-muted">
            {t.status === "disabled"
              ? "Enabling lets him sign in again. His drivers were not changed."
              : "Disabling signs him out at once and stops him signing in. His drivers stay in your list."}
          </p>
          {t.status === "disabled" ? (
            <Button tone="ghost" disabled={update.isPending} onClick={() => go({ status: "active" })}>
              Enable transporter
            </Button>
          ) : (
            <ConfirmButton label="Disable transporter" confirm="Confirm: disable" pending={update.isPending} onConfirm={() => go({ status: "disabled" })} />
          )}
          <Link to={`/drivers?q=${encodeURIComponent(t.name)}`} className="block text-sm text-brand underline-offset-2 hover:underline">
            See his drivers
          </Link>
        </section>
      </div>
      <div className="mt-3 space-y-2">
        <ErrorNote error={transporterError(update.error)} />
        {saved && <SuccessNote>{saved}</SuccessNote>}
      </div>
    </Card>
  );
}

const EMPTY = { number: "", name: "", password: "" };

function AddTransporter({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState<Transporter | null>(null);
  const qc = useQueryClient();
  const on = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const add = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/transporters", { body: { number: cleanNumber(f.number), name: f.name.trim(), password: f.password || null } })),
    onSuccess: (t) => {
      setDone(t);
      setF(EMPTY);
      void qc.invalidateQueries({ queryKey: [KEY] });
    },
  });
  const problem = passwordProblem(f.password);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setDone(null);
    add.mutate();
  };
  return (
    <form onSubmit={submit}>
      <Card title="Add a transporter" actions={closeButton(onClose)}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Mobile number" hint="He signs in with this number">
            <Input required type="tel" inputMode="tel" pattern="\+?[0-9 \-]{10,16}" value={f.number} onChange={on("number")} autoFocus />
          </Field>
          <Field label="Name">
            <Input required maxLength={120} value={f.name} onChange={on("name")} />
          </Field>
          <Field label="Password" hint={problem ?? `Optional, at least ${MIN_PASSWORD} characters. Without one he signs in with a WhatsApp code.`}>
            <PasswordInput minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" value={f.password} onChange={on("password")} />
          </Field>
        </div>
        <div className="mt-4 space-y-3">
          <ErrorNote error={transporterError(add.error)} />
          {done && (
            <SuccessNote>
              {done.name} can now sign in at this site: Sign in → Transporter → {done.number}.
            </SuccessNote>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" tone="ghost" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" disabled={add.isPending || !!problem}>
              {add.isPending ? "Adding…" : "Add transporter"}
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Search, UserPlus } from "lucide-react";
import { type FormEvent, useDeferredValue, useState } from "react";

import { Button, Card, ConfirmButton, cx, ErrorNote, Field, Input, PasswordInput, Pager, Reveal, Select, SkeletonRows, SuccessNote, Switch } from "../components/ui";
import { api, type ConsoleUser, unwrap } from "../lib/api";
import { useMe } from "../lib/auth";
import { timeAgo } from "../lib/format";
import { grantState, nearbyError } from "../lib/nearbyGrant";
import { canEditAccess, MIN_PASSWORD, passwordProblem, type Role, roleHint, ROLES, teamError } from "../lib/team";

const PAGE_SIZE = 20;
const KEY = ["team"] as const;
const EMPTY = { email: "", name: "", role: "operator" as Role, password: "" };

export function Team() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const search = useDeferredValue(q.trim());
  const users = useQuery({
    queryKey: [...KEY, search, page],
    queryFn: () => unwrap(api.GET("/api/v1/console/users", { params: { query: { q: search || undefined, page, page_size: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });
  const me = useMe().data;
  const myId = me?.user_id;
  const canGrant = me?.transporter_nearby_grant ?? false;
  return (
    <div className="stagger space-y-4">
      <h1 className="text-xl font-bold">Team</h1>
      <AddUser />
      <Card
        title={users.data ? `Users (${users.data.total})` : "Users"}
        actions={
          <label className="relative block w-full sm:w-64">
            <span className="sr-only">Search by name or email</span>
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" />
            <Input
              className="pl-9"
              placeholder="Search name or email"
              maxLength={60}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </label>
        }
      >
        <ErrorNote error={teamError(users.error)} />
        {users.isPending && <SkeletonRows rows={3} />}
        {users.data?.total === 0 && <p className="text-sm text-muted">{search ? "Nobody matches that search." : "No users yet."}</p>}
        <ul className="divide-y divide-line">
          {users.data?.items.map((u) => (
            <UserRow key={u.id} user={u} editable={canEditAccess(u, myId)} mine={u.id === myId} canGrant={canGrant} />
          ))}
        </ul>
        {users.data && users.data.total > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={users.data.total} onPage={setPage} />}
      </Card>
    </div>
  );
}

function AddUser() {
  const qc = useQueryClient();
  const [f, setF] = useState(EMPTY);
  const [added, setAdded] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/console/users", { body: { ...f, email: f.email.trim(), name: f.name.trim() } })),
    onSuccess: (u) => {
      setF(EMPTY);
      setAdded(u.email);
      void qc.invalidateQueries({ queryKey: KEY });
    },
  });
  const problem = passwordProblem(f.password);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAdded(null);
    create.mutate();
  };
  const set = (patch: Partial<typeof EMPTY>) => setF((old) => ({ ...old, ...patch }));
  return (
    <Card title="Add a user">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Email">
          <Input type="email" required maxLength={160} autoComplete="off" value={f.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Name">
          <Input required maxLength={120} autoComplete="off" value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Role" hint={roleHint(f.role)}>
          <Select value={f.role} onChange={(e) => set({ role: e.target.value as Role })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="First password" hint={problem ?? `At least ${MIN_PASSWORD} characters. Tell it to them yourself; Spark sends no email.`}>
          <PasswordInput required minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} />
        </Field>
        <div className="space-y-2 sm:col-span-2 lg:col-span-4">
          <ErrorNote error={teamError(create.error)} />
          {added && <SuccessNote>Added {added}. They can sign in now.</SuccessNote>}
          <Button type="submit" className="w-full sm:w-auto" disabled={create.isPending || !!problem}>
            <UserPlus className="size-4" />
            {create.isPending ? "Adding…" : "Add user"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function UserRow({ user, editable, mine, canGrant }: { user: ConsoleUser; editable: boolean; mine: boolean; canGrant: boolean }) {
  const qc = useQueryClient();
  const [setting, setSetting] = useState(false);
  const [saved, setSaved] = useState(false);
  const update = useMutation({
    mutationFn: (body: { role?: Role; is_active?: boolean }) =>
      unwrap(api.PATCH("/api/v1/console/users/{user_id}", { params: { path: { user_id: user.id } }, body })),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const grant = useMutation({
    mutationFn: (allowed: boolean) => unwrap(api.PUT("/api/v1/console/users/{user_id}/transporter-nearby", { params: { path: { user_id: user.id } }, body: { allowed } })),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const finds = grantState(user);
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-0 flex-1 basis-56">
          <span className={cx("block truncate font-semibold", !user.is_active && "text-muted line-through")}>
            {user.name}
            {mine && <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted no-underline">you</span>}
          </span>
          <span className="block truncate text-xs text-muted">
            {user.email} · {!user.is_active ? "switched off" : user.last_login_at ? `signed in ${timeAgo(user.last_login_at)}` : "never signed in"}
          </span>
        </span>
        {editable ? (
          <>
            <label className="w-32">
              <span className="sr-only">Role of {user.name}</span>
              <Select value={user.role} disabled={update.isPending || !user.is_active} onChange={(e) => update.mutate({ role: e.target.value as Role })}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </label>
            <Button
              tone="ghost"
              aria-expanded={setting}
              onClick={() => {
                setSaved(false);
                setSetting((s) => !s);
              }}
            >
              <KeyRound className="size-4" />
              Set password
            </Button>
            {user.is_active ? (
              <ConfirmButton label="Switch off" confirm="Confirm: sign them out" pending={update.isPending} onConfirm={() => update.mutate({ is_active: false })} />
            ) : (
              <Button tone="ghost" disabled={update.isPending} onClick={() => update.mutate({ is_active: true })}>
                Switch on
              </Button>
            )}
          </>
        ) : (
          <span className="text-sm text-muted capitalize">{user.role}</span>
        )}
      </div>
      {canGrant && user.is_active && (
        <div className="text-sm">
          {finds === "owner" ? (
            <span className="text-xs text-muted">Finds transporters nearby, as an owner</span>
          ) : finds === "platform" ? (
            <span className="text-xs text-muted">Finds transporters nearby, given by Spark</span>
          ) : (
            <Switch on={finds === "company"} disabled={grant.isPending} label="May find transporters nearby" onChange={(on) => grant.mutate(on)} />
          )}
        </div>
      )}
      <ErrorNote error={teamError(update.error)} />
      <ErrorNote error={nearbyError(grant.error)} />
      {saved && <SuccessNote>New password saved. {user.name} has been signed out everywhere.</SuccessNote>}
      <Reveal open={setting}>
        <SetPassword
          user={user}
          onClose={(done) => {
            setSetting(false);
            setSaved(done);
          }}
        />
      </Reveal>
    </li>
  );
}

function SetPassword({ user, onClose }: { user: ConsoleUser; onClose: (saved: boolean) => void }) {
  const [password, setPassword] = useState("");
  const reset = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/console/users/{user_id}/password", { params: { path: { user_id: user.id } }, body: { password } })),
    onSuccess: () => onClose(true),
  });
  const problem = passwordProblem(password);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    reset.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg bg-surface p-3">
      <Field label={`New password for ${user.name}`} hint={problem ?? "They are signed out everywhere and must use this one."}>
        <PasswordInput required minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <ErrorNote error={teamError(reset.error)} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={reset.isPending || !password || !!problem}>
          {reset.isPending ? "Saving…" : "Save password"}
        </Button>
        <Button type="button" tone="ghost" onClick={() => onClose(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

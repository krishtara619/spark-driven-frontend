import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { AppDownloadCard } from "../components/AppDownload";
import { Button, Card, ErrorNote, Field, PasswordInput, SuccessNote } from "../components/ui";
import { api, unwrap } from "../lib/api";
import { useMe } from "../lib/auth";
import { MIN_PASSWORD, passwordProblem, teamError } from "../lib/team";

const EMPTY = { current: "", next: "", confirm: "" };

export function Account() {
  const me = useMe().data;
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState(false);
  const change = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/console/password", { body: { current_password: f.current, new_password: f.next } })),
    onSuccess: () => {
      setF(EMPTY);
      setDone(true);
    },
  });
  const problem = passwordProblem(f.next, { confirm: f.confirm, current: f.current });
  const ready = f.current && f.next && f.confirm === f.next && !problem;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setDone(false);
    change.mutate();
  };
  const set = (patch: Partial<typeof EMPTY>) => setF((old) => ({ ...old, ...patch }));
  return (
    <div className="stagger mx-auto max-w-md space-y-4">
      <h1 className="text-xl font-bold">Account</h1>
      <Card title="You">
        <dl className="grid grid-cols-3 gap-y-2 text-sm">
          <dt className="text-muted">Name</dt>
          <dd className="col-span-2 break-words">{me?.name}</dd>
          <dt className="text-muted">Email</dt>
          <dd className="col-span-2 break-all">{me?.email}</dd>
          <dt className="text-muted">Company</dt>
          <dd className="col-span-2 break-words">{me?.tenant_name}</dd>
          <dt className="text-muted">Role</dt>
          <dd className="col-span-2 capitalize">{me?.role}</dd>
        </dl>
      </Card>
      <AppDownloadCard />
      <Card title="Change password">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Current password">
            <PasswordInput required maxLength={200} autoComplete="current-password" value={f.current} onChange={(e) => set({ current: e.target.value })} />
          </Field>
          <Field label="New password" hint={`At least ${MIN_PASSWORD} characters.`}>
            <PasswordInput required minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" value={f.next} onChange={(e) => set({ next: e.target.value })} />
          </Field>
          <Field label="New password again" hint={problem ?? undefined}>
            <PasswordInput required maxLength={200} autoComplete="new-password" value={f.confirm} onChange={(e) => set({ confirm: e.target.value })} />
          </Field>
          <ErrorNote error={teamError(change.error)} />
          {done && <SuccessNote>Password changed. Your other devices have been signed out.</SuccessNote>}
          <Button type="submit" className="w-full sm:w-auto" disabled={change.isPending || !ready}>
            {change.isPending ? "Saving…" : "Change password"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

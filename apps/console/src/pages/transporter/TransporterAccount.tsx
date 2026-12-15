import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { AppDownloadCard } from "../../components/AppDownload";
import { Button, Card, ErrorNote, Field, PasswordInput, SuccessNote } from "../../components/ui";
import { api, unwrap } from "../../lib/api";
import { MIN_PASSWORD, passwordProblem } from "../../lib/team";
import { transporterError } from "../../lib/transporter";
import { useTransporterMe } from "../../lib/transporterAuth";

const EMPTY = { current: "", next: "", confirm: "" };

/** A transporter who signed in with a code has no password yet: the same form sets the first one. */
export function TransporterAccount() {
  const me = useTransporterMe().data;
  const qc = useQueryClient();
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState(false);
  const has = !!me?.has_password;
  const change = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/v1/transporter/password", { body: { current_password: has ? f.current : null, new_password: f.next } })),
    onSuccess: () => {
      setF(EMPTY);
      setDone(true);
      void qc.invalidateQueries({ queryKey: ["transporter", "me"] });
    },
  });
  const problem = passwordProblem(f.next, { confirm: f.confirm, current: f.current });
  const ready = (!has || f.current) && f.next && f.confirm === f.next && !problem;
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
          <dt className="text-muted">Mobile</dt>
          <dd className="col-span-2">{me?.number}</dd>
          <dt className="text-muted">Company</dt>
          <dd className="col-span-2 break-words">{me?.company}</dd>
        </dl>
      </Card>
      <AppDownloadCard />
      <Card title={has ? "Change password" : "Set a password"}>
        <form onSubmit={submit} className="space-y-3">
          {has && (
            <Field label="Current password">
              <PasswordInput required maxLength={200} autoComplete="current-password" value={f.current} onChange={(e) => set({ current: e.target.value })} />
            </Field>
          )}
          <Field label="New password" hint={`At least ${MIN_PASSWORD} characters.`}>
            <PasswordInput required minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" value={f.next} onChange={(e) => set({ next: e.target.value })} />
          </Field>
          <Field label="New password again" hint={problem ?? undefined}>
            <PasswordInput required maxLength={200} autoComplete="new-password" value={f.confirm} onChange={(e) => set({ confirm: e.target.value })} />
          </Field>
          <ErrorNote error={transporterError(change.error)} />
          {done && <SuccessNote>Password saved. Your other devices have been signed out.</SuccessNote>}
          <Button type="submit" className="w-full sm:w-auto" disabled={change.isPending || !ready}>
            {change.isPending ? "Saving…" : has ? "Change password" : "Set password"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

import { MapPinned } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";

import { ThemeSwitch } from "../components/ThemeSwitch";
import { Button, ErrorNote, Field, Input } from "../components/ui";
import { isStatus } from "../lib/api";
import { useLogin, useMe } from "../lib/auth";

export function Login() {
  const me = useMe();
  const login = useLogin();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/trips";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (me.data) return <Navigate to={from} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password }, { onSuccess: () => nav(from, { replace: true }) });
  };
  const error = isStatus(login.error, 429) ? new Error("Too many attempts. Wait a minute and try again.") : login.error;

  return (
    <div className="relative grid min-h-full place-items-center p-4">
      <ThemeSwitch className="absolute top-4 right-4" />
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-panel p-6 shadow-sm">
        <div className="flex items-center gap-2 text-lg font-bold text-brand">
          <MapPinned className="size-6" />
          Spark Console
        </div>
        <Field label="Email">
          <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <ErrorNote error={error} />
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}

import { BellRing, MapPinned, Route, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";

import { Lottie } from "../components/Lottie";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { Button, ErrorNote, Field, Input, PasswordInput } from "../components/ui";
import { isStatus } from "../lib/api";
import { useLogin, useMe } from "../lib/auth";

const POINTS = [
  { Icon: Route, text: "Live position, distance covered and ETA for every trip" },
  { Icon: BellRing, text: "Alerts when a truck halts or its signal goes quiet" },
  { Icon: ShieldCheck, text: "Tracking only with the driver's consent" },
];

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
    <div className="relative grid min-h-full lg:grid-cols-2">
      <ThemeSwitch className="absolute top-4 right-4 z-10" />

      <aside className="relative hidden overflow-hidden bg-linear-to-br from-teal-600 via-brand to-brand-strong p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="relative flex items-center gap-2 text-lg font-bold">
          <MapPinned className="size-6" />
          Spark
        </div>
        <div className="stagger relative space-y-6">
          <div className="rounded-3xl bg-white/95 p-4 shadow-lift">
            <Lottie name="truck" label="A truck on the road, sharing its location" className="mx-auto w-full max-w-md" />
          </div>
          <h1 className="text-3xl leading-tight font-bold tracking-tight">Know where every truck is, without a phone call.</h1>
          <ul className="space-y-3 text-sm text-white/90">
            {POINTS.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/15">
                  <Icon className="size-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/70">Consent-based vehicle tracking</p>
      </aside>

      <main className="grid place-items-center p-4">
        <form onSubmit={submit} className="stagger w-full max-w-sm space-y-4 rounded-2xl border border-line bg-panel p-6 shadow-lift">
          <Lottie name="truck" className="mx-auto w-40 lg:hidden" />
          <div>
            <div className="flex items-center gap-2 text-lg font-bold text-brand">
              <MapPinned className="size-6" />
              Spark Console
            </div>
            <p className="mt-1 text-sm text-muted">Sign in to see your trips and drivers.</p>
          </div>
          <Field label="Email">
            <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </Field>
          <Field label="Password">
            <PasswordInput autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <ErrorNote error={error} />
          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </main>
    </div>
  );
}

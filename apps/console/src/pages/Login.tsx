import { BellRing, MapPinned, Route, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router";

import { Lottie } from "../components/Lottie";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { Button, ErrorNote, Field, Input, PasswordInput, Segmented, Select, SuccessNote } from "../components/ui";
import { isStatus } from "../lib/api";
import { useLogin, useMe } from "../lib/auth";
import { cleanNumber } from "../lib/drivers";
import { companiesToChoose, isOtp, transporterError } from "../lib/transporter";
import { TRANSPORTER_HOME, useSendCode, useTransporterLogin, useTransporterMe } from "../lib/transporterAuth";

const POINTS = [
  { Icon: Route, text: "Live position, distance covered and ETA for every trip" },
  { Icon: BellRing, text: "Alerts when a truck halts or its signal goes quiet" },
  { Icon: ShieldCheck, text: "Tracking only with the driver's consent" },
];

const WHO = [
  { value: "company", label: "Company" },
  { value: "transporter", label: "Transporter" },
] as const;
type Who = (typeof WHO)[number]["value"];

/** Two kinds of people sign in here: a company's staff by email, a transporter by phone number. */
export function Login() {
  const [params, setParams] = useSearchParams();
  const who: Who = params.get("as") === "transporter" ? "transporter" : "company";
  const pick = (v: Who) => setParams(v === "transporter" ? { as: v } : {}, { replace: true, state: null });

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
        <div className="stagger w-full max-w-sm space-y-4 rounded-2xl border border-line bg-panel p-6 shadow-lift">
          <Lottie name="truck" className="mx-auto w-40 lg:hidden" />
          <div>
            <div className="flex items-center gap-2 text-lg font-bold text-brand">
              <MapPinned className="size-6" />
              Spark Console
            </div>
            <p className="mt-1 text-sm text-muted">Sign in to see your trips and drivers.</p>
          </div>
          <Segmented label="Who is signing in" value={who} options={[...WHO]} onChange={pick} />
          {who === "company" ? <CompanyForm /> : <TransporterForm />}
        </div>
      </main>
    </div>
  );
}

function CompanyForm() {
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
    <form onSubmit={submit} className="space-y-4">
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
  );
}

const PROOFS = [
  { value: "password", label: "Password" },
  { value: "code", label: "WhatsApp code" },
] as const;
type ProofKind = (typeof PROOFS)[number]["value"];

/** The phone number is the transporter's identity; a password or a code sent to it proves it. */
function TransporterForm() {
  const me = useTransporterMe();
  const login = useTransporterLogin();
  const send = useSendCode();
  const nav = useNavigate();
  const state = useLocation().state as { from?: string } | null;
  const from = state?.from?.startsWith("/transporter") ? state.from : TRANSPORTER_HOME;
  const [number, setNumber] = useState("");
  const [kind, setKind] = useState<ProofKind>("password");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [company, setCompany] = useState("");

  if (me.data) return <Navigate to={from} replace />;

  const companies = companiesToChoose(login.error);
  const clean = cleanNumber(number);
  const ready = clean.length >= 10 && (kind === "password" ? password.length > 0 : isOtp(otp)) && (!companies || company);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const base = { number: clean, ...(company ? { company } : {}) };
    login.mutate(kind === "password" ? { ...base, password } : { ...base, otp }, { onSuccess: () => nav(from, { replace: true }) });
  };
  const change = (v: ProofKind) => {
    setKind(v);
    setCompany("");
    login.reset();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Mobile number" hint="The number your company registered for you">
        <Input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          pattern="\+?[0-9 \-]{10,16}"
          value={number}
          onChange={(e) => {
            setNumber(e.target.value);
            setCompany("");
          }}
          autoFocus
        />
      </Field>
      <Segmented label="Sign in with" size="sm" value={kind} options={[...PROOFS]} onChange={change} />
      {kind === "password" ? (
        <Field label="Password">
          <PasswordInput autoComplete="current-password" required maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      ) : (
        <div className="space-y-3">
          <Button type="button" tone="ghost" className="w-full" disabled={clean.length < 10 || send.isPending} onClick={() => send.mutate(clean)}>
            {send.isPending ? "Sending…" : send.isSuccess ? "Send the code again" : "Send code on WhatsApp"}
          </Button>
          <ErrorNote error={transporterError(send.error)} />
          {send.isSuccess && <SuccessNote>If this number is registered, a 6-digit code is on its way. It works for 10 minutes.</SuccessNote>}
          <Field label="Code">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
        </div>
      )}
      {companies && (
        <Field label="Company" hint="This number works with more than one company">
          <Select required value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="">Choose a company</option>
            {companies.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {!(companies && !company) && <ErrorNote error={transporterError(login.error)} />}
      <Button type="submit" className="w-full" disabled={login.isPending || !ready}>
        {login.isPending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

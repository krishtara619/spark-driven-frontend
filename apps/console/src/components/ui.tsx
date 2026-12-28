import { MOBILE_HINT, MOBILE_PATTERN, typedMobile, typedVehicle, VEHICLE_HINT, VEHICLE_PATTERN } from "../lib/numberRules";
import { Eye, EyeOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useEffect, useId, useState } from "react";

import { Lottie, type LottieName } from "./Lottie";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** Goes with the `row-in` class: the row's place in the list sets how long it waits to appear. */
export const rowIn = (i: number) => ({ "--i": i }) as CSSProperties;

type Tone = "primary" | "ghost" | "danger";

export function Button({ tone = "primary", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition duration-200 ease-out-soft",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50",
        "enabled:active:scale-[0.97]",
        tone === "primary" && "bg-linear-to-b from-[#11857b] to-brand text-white shadow-sm shadow-brand/30 inset-shadow-[0_1px_0_rgb(255_255_255/0.18)] enabled:hover:-translate-y-px enabled:hover:from-brand enabled:hover:to-brand-strong enabled:hover:shadow-md enabled:hover:shadow-brand/30",
        tone === "ghost" && "border border-line bg-panel shadow-xs enabled:hover:border-brand/40 enabled:hover:bg-tint",
        tone === "danger" && "bg-red-700 text-white shadow-sm shadow-red-700/30 enabled:hover:bg-red-800",
        className,
      )}
    />
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cx(
        "min-h-10 w-full rounded-lg border border-line bg-panel px-3 text-sm shadow-xs outline-none transition duration-200",
        "placeholder:text-muted/80 hover:border-brand/40 focus:border-brand focus:ring-4 focus:ring-brand/15",
        className,
      )}
    />
  );
}

type TextInput = InputHTMLAttributes<HTMLInputElement>;

function cleaned(clean: (raw: string) => string, onChange: TextInput["onChange"]): TextInput["onChange"] {
  return (e) => {
    e.target.value = clean(e.target.value);
    onChange?.(e);
  };
}

/** A mobile number: digits only, the rule of HLD §27. */
export function MobileInput({ onChange, ...rest }: TextInput) {
  return <Input type="tel" inputMode="tel" maxLength={16} pattern={MOBILE_PATTERN} title={MOBILE_HINT} placeholder="9876543210" {...rest} onChange={cleaned(typedMobile, onChange)} />;
}

/** An Indian vehicle number, typed in capitals without spaces. */
export function VehicleInput({ onChange, ...rest }: TextInput) {
  return <Input maxLength={14} autoCapitalize="characters" pattern={VEHICLE_PATTERN} title={VEHICLE_HINT} placeholder="HR55AB1234" {...rest} onChange={cleaned(typedVehicle, onChange)} />;
}

export function PasswordInput({ className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...rest} type={shown ? "text" : "password"} className={cx("pr-11", className)} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted transition hover:text-brand focus-visible:text-brand focus-visible:outline-none"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("overflow-hidden rounded-2xl border border-line bg-panel shadow-card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-linear-to-r from-tint/70 to-transparent px-4 py-3">
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset",
        status === "open"
          ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-400/20"
          : "bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/20",
      )}
    >
      <span className={cx("size-1.5 rounded-full", status === "open" ? "bg-emerald-500" : "bg-slate-400")} aria-hidden />
      {status}
    </span>
  );
}

export function LiveDot({ live }: { live: boolean }) {
  return (
    <span role="img" aria-label={live ? "live" : "not live"} className="relative inline-flex size-2.5 shrink-0">
      {live && <span className="absolute inset-0 animate-beacon rounded-full bg-emerald-500" />}
      <span className={cx("relative size-2.5 rounded-full", live ? "bg-emerald-500" : "bg-slate-400")} />
    </span>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = error instanceof Error ? error.message : "Something went wrong";
  return (
    <motion.p
      role="alert"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, x: [0, -5, 5, -3, 3, 0] }}
      transition={{ duration: 0.4 }}
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
    >
      {msg}
    </motion.p>
  );
}

/** A finished action, said once with a drawn tick. */
export function SuccessNote({ children }: { children: ReactNode }) {
  return (
    <motion.p
      role="status"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
    >
      <Lottie name="success" loop={false} className="size-7 shrink-0" />
      <span>{children}</span>
    </motion.p>
  );
}

/** Shown while the session is being checked, before any page can draw. */
export function Splash() {
  return (
    <div role="status" aria-label="Loading" className="grid min-h-full place-items-center">
      <span className="relative grid size-12 place-items-center">
        <span className="absolute inset-0 animate-beacon rounded-full bg-brand" />
        <span className="relative size-12 rounded-full bg-linear-to-br from-teal-500 to-brand-strong shadow-lift" />
      </span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("skeleton", className)} />;
}

/** Stands in for a list while its first page loads. */
export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3.5">
          <Skeleton className="size-2.5 rounded-full" />
          <Skeleton className="h-4 w-1/4 min-w-24" />
          <Skeleton className="hidden h-4 w-1/5 sm:block" />
          <Skeleton className="ml-auto h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Stands in for a card of label and value pairs. */
export function SkeletonLines({ lines = 4 }: { lines?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="flex gap-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ animation, title, hint, children }: { animation: LottieName; title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex animate-fade flex-col items-center gap-1 px-4 py-8 text-center">
      <Lottie name={animation} className={animation === "truck" ? "w-56 max-w-full" : "size-32"} />
      <p className="font-semibold">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** A row of choices where the highlight slides to the one picked. `role` is tablist for filters. */
export function Segmented<T extends string>({ value, options, onChange, label, size = "md" }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  const id = useId();
  return (
    <div className="flex rounded-lg border border-line bg-surface p-0.5" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "relative rounded-md py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
            size === "sm" ? "px-2.5 sm:px-3" : "px-3",
            value === o.value ? "text-ink" : "text-muted hover:text-ink",
          )}
        >
          {value === o.value && <motion.span layoutId={id} className="absolute inset-0 rounded-md bg-panel shadow-sm ring-1 ring-line" transition={SPRING} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export const SPRING = { type: "spring", stiffness: 500, damping: 38 } as const;

/** Opens and closes its child with a height animation, so the page below slides instead of jumping. */
export function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  return (
    <nav className="flex items-center justify-between gap-2 pt-3 text-sm text-muted" aria-label="Pagination">
      <span>
        {from}–{Math.min(total, page * pageSize)} of {total}
      </span>
      <div className="flex gap-2">
        <Button tone="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button tone="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cx(
        "min-h-10 w-full rounded-lg border border-line bg-panel px-3 text-sm shadow-xs outline-none transition duration-200",
        "hover:border-brand/40 focus:border-brand focus:ring-4 focus:ring-brand/15",
        className,
      )}
    />
  );
}

/** Destructive actions take two clicks: the first arms the button for five seconds. */
export function ConfirmButton({ label, confirm, onConfirm, pending, className }: {
  label: ReactNode;
  confirm: ReactNode;
  onConfirm: () => void;
  pending?: boolean;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 5_000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <Button
      tone={armed ? "danger" : "ghost"}
      className={className}
      disabled={pending}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
    >
      {armed ? confirm : label}
    </Button>
  );
}

export function Switch({ on, label, disabled, onChange }: { on: boolean; label: ReactNode; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="inline-flex min-h-10 items-center gap-2 text-left text-sm disabled:opacity-50">
      <span className={cx("relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200", on ? "bg-brand" : "bg-line")}>
        <span className={cx("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200", on && "translate-x-4")} />
      </span>
      {label}
    </button>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-linear-to-br from-panel to-tint p-4 shadow-card transition duration-200 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</div>
    </div>
  );
}

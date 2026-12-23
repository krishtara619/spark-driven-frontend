import { Check, Copy, MessageCircle } from "lucide-react";
import { useState } from "react";

import { AppDownloadLink } from "../../components/AppDownload";
import { Button, cx } from "../../components/ui";
import type { Driver } from "../../lib/api";
import { useMe } from "../../lib/auth";
import { inviteMessage, type Presence, presence } from "../../lib/drivers";
import { dateTime, whatsappUrl } from "../../lib/format";

const STATUS_TONE: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  invited: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  disabled: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export function DriverStatus({ status }: { status: string }) {
  return <span className={cx("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", STATUS_TONE[status] ?? STATUS_TONE.disabled)}>{status}</span>;
}

export function FreeBadge({ free }: { free: boolean }) {
  if (!free) return null;
  return <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">free for load</span>;
}

const DOT: Record<Presence, string> = {
  live: "bg-emerald-500 ring-4 ring-emerald-500/20",
  stale: "bg-amber-500",
  none: "bg-slate-400",
};
const DOT_LABEL: Record<Presence, string> = { live: "location live", stale: "location old", none: "no location" };

export function PresenceDot({ driver }: { driver: Driver }) {
  const p = presence(driver);
  return <span role="img" aria-label={DOT_LABEL[p]} title={DOT_LABEL[p]} className={cx("inline-block size-2.5 shrink-0 rounded-full", DOT[p])} />;
}

type InviteProps = { number: string; code: string; expiresAt: string };

export function InviteCode(props: InviteProps) {
  return <InviteCodeCard {...props} company={useMe().data?.tenant_name ?? "Your transporter"} />;
}

/** The invite code exists only in this response; it is shown once and never again. */
export function InviteCodeCard({ number, code, expiresAt, company }: InviteProps & { company: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2_000);
  };
  return (
    <div className="space-y-3 rounded-lg border border-brand/30 bg-surface p-4">
      <p className="text-xs font-medium text-muted uppercase">Invite code</p>
      <p className="font-mono text-3xl font-bold tracking-[0.3em] break-all">{code}</p>
      <p className="text-xs text-muted">
        Valid until {dateTime(expiresAt)}, single use. It is shown only now. The driver with number {number} enters it in the app.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button tone="ghost" onClick={copy}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy code"}
        </Button>
        <a href={whatsappUrl(number, inviteMessage(company, code, window.location.origin))} target="_blank" rel="noreferrer noopener">
          <Button>
            <MessageCircle className="size-4" />
            Send on WhatsApp
          </Button>
        </a>
      </div>
      <AppDownloadLink className="inline-block text-xs font-medium text-brand underline-offset-2 hover:underline" />
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";

import { Button, Card, ConfirmButton, ErrorNote, SkeletonLines } from "../components/ui";
import { api, isStatus, type Trip, unwrap } from "../lib/api";
import { dateTime } from "../lib/format";
import { shareMessage } from "../lib/share";

/** The customer's live link: make it, send it, end it. */
export function ShareCard({ trip }: { trip: Trip }) {
  const qc = useQueryClient();
  const key = ["trip", trip.id, "share", trip.status];
  const params = { path: { trip_id: trip.id } };
  const [copied, setCopied] = useState(false);
  const link = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET("/api/v1/trips/{trip_id}/share", { params })).catch((e) => {
        if (isStatus(e, 404)) return null;
        throw e;
      }),
  });
  const start = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/trips/{trip_id}/share", { params })),
    onSuccess: (made) => qc.setQueryData(key, made),
  });
  const stop = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/v1/trips/{trip_id}/share", { params })),
    onSuccess: () => qc.setQueryData(key, null),
  });
  const refused = isStatus(start.error, 409) ? new Error("This trip closed more than a week ago, so it can no longer be shared.") : start.error;
  const url = link.data?.url;
  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2_000);
  };

  return (
    <Card title="Share with customer">
      {link.isPending ? (
        <SkeletonLines lines={2} />
      ) : url ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-surface px-3 py-2 text-xs break-all text-muted">{url}</p>
          <p className="text-xs text-muted">
            Anyone with this link sees the truck on a map and its ETA. The driver, the number plate in full and the load details stay hidden.{" "}
            {link.data?.expires_at ? `Works until ${dateTime(link.data.expires_at)}.` : "Works until 7 days after the trip is closed."}
          </p>
          <ErrorNote error={stop.error} />
          <div className="flex flex-wrap gap-2">
            <Button tone="ghost" onClick={copy}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <a href={`https://wa.me/?text=${encodeURIComponent(shareMessage(trip.vehicle_no, url))}`} target="_blank" rel="noreferrer noopener">
              <Button>
                <MessageCircle className="size-4" />
                WhatsApp
              </Button>
            </a>
            <ConfirmButton label="End link" confirm="End it for everyone" onConfirm={() => stop.mutate()} pending={stop.isPending} />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">Give your customer a live map of this truck. No login needed, and you can end it at any time.</p>
          <ErrorNote error={link.error ?? refused} />
          <Button tone="ghost" onClick={() => start.mutate()} disabled={start.isPending}>
            <Share2 className="size-4" />
            Create live link
          </Button>
        </div>
      )}
    </Card>
  );
}

import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";

import { api, unwrap } from "../lib/api";
import { megabytes } from "../lib/releases";
import { Button, Card } from "./ui";

const FILE = "/api/v1/app/download/apk";

/** The newest published build. The server picks it and checks who asks; this only shows it. */
function useAppRelease() {
  return useQuery({ queryKey: ["app", "download"], queryFn: () => unwrap(api.GET("/api/v1/app/download")), staleTime: 5 * 60_000 }).data?.release;
}

export function AppDownloadCard() {
  const release = useAppRelease();
  return (
    <Card title="Driver app for Android">
      <div className="space-y-3 text-sm">
        {release ? (
          <>
            <p>
              <span className="font-semibold">Version {release.version_name}</span>
              <span className="text-muted"> · {megabytes(release.size_bytes)}</span>
            </p>
            {release.notes && <p className="break-words text-muted">{release.notes}</p>}
            <a href={FILE} download className="inline-block">
              <Button type="button">
                <Download className="size-4" aria-hidden />
                Download the app
              </Button>
            </a>
            <p className="text-xs text-muted">
              Open this page on the phone, or send the file to it. Android asks once to allow the install. Drivers and transporters use the same app.
            </p>
          </>
        ) : (
          <p className="text-muted">{release === null ? "No app has been published yet." : "Checking…"}</p>
        )}
      </div>
    </Card>
  );
}

/** A plain link for places that only mention the app; nothing when there is no build to give. */
export function AppDownloadLink({ className }: { className?: string }) {
  const release = useAppRelease();
  if (!release) return null;
  return (
    <a href={FILE} download className={className}>
      Download the driver app ({megabytes(release.size_bytes)})
    </a>
  );
}

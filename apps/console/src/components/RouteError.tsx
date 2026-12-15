import { useEffect } from "react";
import { useRouteError } from "react-router";

import { isMissingPart, reloadForNewBuild } from "../lib/staleBuild";
import { Button } from "./ui";

/** Shown in place of a page that threw. A page that is missing after a deploy reloads itself once first. */
export function RouteError() {
  const error = useRouteError();
  const stale = isMissingPart(error);
  useEffect(() => {
    if (stale) reloadForNewBuild();
    else console.error(error);
  }, [stale, error]);
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-4 text-center">
      <div className="space-y-3">
        <h1 className="text-xl font-bold">{stale ? "A new version of Spark is ready" : "This page could not be shown"}</h1>
        <p className="text-sm text-muted">
          {stale ? "Reload to get it. Nothing you saved is lost." : "Reload the page. If it keeps happening, tell your administrator what you were doing."}
        </p>
        <Button onClick={() => location.reload()}>Reload</Button>
      </div>
    </main>
  );
}

/** A deploy replaces the built files; a tab opened before it still asks for the old names (HLD §19, "Pages and caching"). */

const KEY = "spark:reloaded-at";
export const RELOAD_GAP_MS = 30_000;

/** At most one reload in 30 s, so a file that is really broken can never loop the page. */
export const mayReload = (now: number, last: number | null): boolean => last === null || !Number.isFinite(last) || now - last > RELOAD_GAP_MS;

/** The browser's own words (Chrome, Firefox, Safari) for a part of the app that could not be fetched. */
export const isMissingPart = (error: unknown): boolean =>
  error instanceof Error && /dynamically imported module|importing a module script failed|unable to preload css/i.test(error.message);

/** Loads the new build. False when it was just tried, or the browser keeps no session storage. */
export function reloadForNewBuild(): boolean {
  try {
    const last = sessionStorage.getItem(KEY);
    if (!mayReload(Date.now(), last === null ? null : Number(last))) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

export function watchForNewBuild(): void {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewBuild()) event.preventDefault();
  });
}

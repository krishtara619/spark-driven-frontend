/** Handing over to the Android app on the same phone (HLD §20.8). The address carries no token and no trip. */
export const NO_APP = "no";

export const isAndroid = (userAgent: string): boolean => /android/i.test(userAgent);

/** Chrome opens the app, or comes back to this page with ?app=no when the phone has none. */
export function appLink(page: { origin: string; pathname: string }): string {
  const back = encodeURIComponent(`${page.origin}${page.pathname}?app=${NO_APP}`);
  return `intent://trip#Intent;scheme=sparkdriven;S.browser_fallback_url=${back};end`;
}

export const appMissing = (search: string): boolean => new URLSearchParams(search).get("app") === NO_APP;

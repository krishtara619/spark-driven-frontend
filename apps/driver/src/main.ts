import type { Schemas } from "@spark/api";
import { next, preference, setPreference, startTheme } from "@spark/theme";

import { watchBattery } from "./battery";
import { FixBuffer, type Fix } from "./buffer";
import { appLink, appMissing, isAndroid } from "./handoff";
import { initialLang, strings, type Strings } from "./i18n";
import { afterSend, worthKeeping } from "./policy";
import { BEACON, ICON, screenKey, TICK, TRUCK } from "./screen";

type TripInfo = Schemas["DriverTripOut"];
type View = "loading" | "consent" | "sharing" | "finished" | "expired" | "noLink" | "denied" | "noGps";

const THEME_ICON = { light: "☀", dark: "☾", system: "◐" } as const;
const TOKEN_KEY = "spark.token";
const SHARING_KEY = "spark.sharing";
const BATTERY_OK_KEY = "spark.battery-ok"; // the link whose driver agreed to the text that names the battery
const FLUSH_AT = 10;
const APP_CHECK_MS = 60_000;

const app = document.getElementById("app") as HTMLElement;
let lang = initialLang();
let t: Strings = strings(lang);
let view: View = "loading";
let trip: TripInfo | null = null;
let buffer: FixBuffer | null = null;
let lastFix: Fix | undefined;
let lastSentAt = 0;
let accuracy: number | null = null;
let battery: () => number | undefined = () => undefined;
let offline = false;
let failures = 0;
let waitUntil = 0;
let sending = false;
let watchId: number | null = null;
let ticker: number | null = null;
let wakeLock: WakeLockSentinel | null = null;
let drawn = "";
let appCheckedAt = 0;

/** The token arrives in the fragment, is kept for reloads, and is wiped from the address bar. */
function readToken(): string | null {
  const fromLink = location.hash.slice(1);
  if (fromLink) {
    localStorage.setItem(TOKEN_KEY, fromLink);
    history.replaceState(null, "", location.pathname + location.search);
    return fromLink;
  }
  return localStorage.getItem(TOKEN_KEY);
}

const token = readToken();

async function call(path: string, init: RequestInit = {}): Promise<Response | null> {
  try {
    return await fetch(`/api/v1${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

async function load() {
  if (!token) return show("noLink");
  const res = await call("/driver/trip");
  if (!res) {
    offline = true;
    render();
    return void setTimeout(load, 5_000);
  }
  if (res.status === 410) return finish("finished");
  if (!res.ok) return finish("expired");
  trip = (await res.json()) as TripInfo;
  appCheckedAt = Date.now();
  buffer = new FixBuffer(localStorage, `spark.buf.${token.slice(0, 16)}`);
  offline = false;
  if (localStorage.getItem(SHARING_KEY) === token) start();
  else show("consent");
}

function start() {
  if (!("geolocation" in navigator)) return show("noGps");
  localStorage.setItem(SHARING_KEY, token as string);
  if (localStorage.getItem(BATTERY_OK_KEY) === token) void watchBattery(navigator as object).then((read) => (battery = read));
  watchId = navigator.geolocation.watchPosition(onFix, onGeoError, {
    enableHighAccuracy: true,
    maximumAge: 10_000,
    timeout: 60_000,
  });
  ticker = window.setInterval(() => void flush().then(() => checkApp()).then(render), (trip?.send_every_s ?? 30) * 1000);
  void keepAwake();
  show("sharing");
}

function onFix(pos: GeolocationPosition) {
  const { latitude, longitude, accuracy: acc, speed } = pos.coords;
  const pct = battery();
  const fix: Fix = {
    lat: latitude,
    lon: longitude,
    at: new Date(pos.timestamp).toISOString(),
    accuracy_m: Math.round(acc),
    ...(speed != null && speed >= 0 ? { speed_kmh: Math.round(speed * 3.6) } : {}),
    ...(pct === undefined ? {} : { battery_pct: pct }),
  };
  accuracy = fix.accuracy_m ?? null;
  if (worthKeeping(lastFix, fix)) {
    buffer?.push(fix);
    lastFix = fix;
  }
  if ((buffer?.size ?? 0) >= FLUSH_AT) void flush();
  render();
}

function onGeoError(err: GeolocationPositionError) {
  if (err.code === err.PERMISSION_DENIED) {
    stopWatching();
    show("denied");
  }
}

async function flush(): Promise<void> {
  if (!buffer || !trip || sending || buffer.size === 0 || Date.now() < waitUntil) return;
  sending = true;
  const batch = buffer.peek(trip.batch_max);
  const res = await call("/pings", { method: "POST", body: JSON.stringify({ fixes: batch }), keepalive: true });
  const outcome = afterSend(res?.status ?? 0, res?.headers.get("Retry-After") ?? null, failures);
  sending = false;
  offline = res === null;
  if (outcome.kind === "sent") {
    buffer.drop(batch.length);
    failures = 0;
    lastSentAt = Date.now();
    if (buffer.size >= trip.batch_max) return flush();
  } else if (outcome.kind === "wait") {
    failures += 1;
    waitUntil = Date.now() + outcome.ms;
  } else {
    finish(outcome.reason);
  }
}

/** Is the app on this phone sending too? Asked once a minute; a failed answer changes nothing. */
async function checkApp(now = false): Promise<void> {
  if (!trip || !isAndroid(navigator.userAgent) || (!now && Date.now() - appCheckedAt < APP_CHECK_MS)) return;
  appCheckedAt = Date.now();
  const res = await call("/driver/trip");
  if (res?.ok) trip = (await res.json()) as TripInfo;
}

async function keepAwake() {
  try {
    wakeLock = (await navigator.wakeLock?.request("screen")) ?? null;
  } catch {
    wakeLock = null;
  }
}

function stopWatching() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  if (ticker !== null) clearInterval(ticker);
  watchId = ticker = null;
  void wakeLock?.release().catch(() => undefined);
  wakeLock = null;
}

/** The server said this trip is over (410) or this link is dead (401): nothing left will ever be accepted. */
function finish(reason: "finished" | "expired") {
  stopWatching();
  buffer?.clear();
  localStorage.removeItem(SHARING_KEY);
  localStorage.removeItem(BATTERY_OK_KEY);
  localStorage.removeItem(TOKEN_KEY);
  show(reason);
}

function show(next: View) {
  view = next;
  render();
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

function ago(ms: number): string {
  if (!ms) return t.never;
  const min = Math.floor((Date.now() - ms) / 60_000);
  return min < 1 ? t.justNow : `${min} ${t.minAgo}`;
}

function when(iso: string): string {
  return new Date(iso).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function tripCard(): string {
  if (!trip) return "";
  return `<section class="card">
    <div class="row"><span class="label">${t.vehicle}</span><span class="big">${esc(trip.vehicle_no)}</span></div>
    ${trip.destination ? `<div class="row"><span class="label">${t.destination}</span><span>${esc(trip.destination)}</span></div>` : ""}
  </section>`;
}

/** The numbers that move while sharing. Each is written into the element carrying the same data-live name. */
const live = (): Record<string, string> => ({
  lastSent: ago(lastSentAt),
  waiting: String(buffer?.size ?? 0),
  accuracy: accuracy === null ? "–" : `${accuracy} m`,
});

const tile = (name: string, label: string) => `<div class="tile"><b data-live="${name}">${live()[name]}</b><span>${label}</span></div>`;
const bad = (text: string) => `<p class="note bad" role="alert">${ICON.alert}<span>${text}</span></p>`;

function appCard(): string {
  if (!isAndroid(navigator.userAgent)) return "";
  if (trip?.app_active) return `<p class="note good" role="status">${ICON.shield}<span>${t.appActive}</span></p>`;
  return `<section class="card"><p>${appMissing(location.search) ? t.appMissing : t.appOffer}</p>
    <a class="secondary" href="${esc(appLink(location))}">${t.appOpen}</a></section>`;
}

function body(): string {
  switch (view) {
    case "loading":
      return `<div class="skeleton" role="status" aria-label="${t.loading}"></div><div class="skeleton short"></div>`;
    case "consent":
      return `<section class="card hero">${TRUCK}</section>${tripCard()}<section class="card"><p>${t.consent}</p>
        <p class="promise">${ICON.shield}<span>${t.promise}</span></p>
        <p class="muted">${t.until}: ${esc(when(trip?.expires_at ?? ""))}</p>
        <button class="primary" data-action="start">${t.start}</button></section>${appCard()}`;
    case "sharing":
      return `${tripCard()}${appCard()}<section class="card">
        <div class="status">${BEACON}${t.sharing}</div>
        ${trip?.app_active ? "" : `<p class="muted">${t.keepOpen}</p>`}
        <div class="tiles">${tile("lastSent", t.lastSent)}${tile("waiting", t.waiting)}${tile("accuracy", t.accuracy)}</div>
      </section>`;
    case "denied":
      return `${bad(t.denied)}<button class="primary" data-action="start">${t.resume}</button>`;
    case "noGps":
      return bad(t.noGps);
    case "noLink":
      return bad(t.noLink);
    case "finished":
      return `<section class="card done">${TICK}${t.finished}</section>`;
    case "expired":
      return bad(t.expired);
  }
}

/** Redraws only when the screen itself changes; otherwise it rewrites the live numbers, so nothing flickers or restarts. */
function render() {
  const pref = preference();
  const key = screenKey({ view, lang, theme: pref, offline, vehicle: trip?.vehicle_no, appActive: trip?.app_active });
  if (key === drawn) {
    const now = live();
    app.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => (el.textContent = now[el.dataset.live as string] ?? ""));
    return;
  }
  drawn = key;
  document.documentElement.lang = lang;
  app.innerHTML = `<header><span class="logo">${ICON.pin}</span><h1>${t.title}</h1>
    <button class="chip" data-action="theme" aria-label="${t.themeLabel}: ${t.theme[pref]}">${THEME_ICON[pref]} ${t.theme[pref]}</button>
    <button class="chip" data-action="lang">${t.lang}</button></header>
    ${offline ? `<p class="note">${ICON.offline}<span>${t.offline}</span></p>` : ""}${body()}`;
}

app.addEventListener("click", (e) => {
  const action = (e.target as HTMLElement).closest<HTMLElement>("[data-action]")?.dataset.action;
  if (action === "start") {
    if (view === "consent" && token) localStorage.setItem(BATTERY_OK_KEY, token);
    start();
  }
  else if (action === "theme") {
    setPreference(next(preference()));
    render();
  }
  else if (action === "lang") {
    lang = lang === "hi" ? "en" : "hi";
    t = strings(lang);
    render();
  }
});

document.addEventListener("visibilitychange", () => {
  if (view !== "sharing") return;
  if (document.visibilityState === "visible") void keepAwake();
  void flush().then(() => checkApp(document.visibilityState === "visible")).then(render);
});

// A second link tapped into an already-open tab only changes the fragment; start over with the new token.
window.addEventListener("hashchange", () => location.hash.length > 1 && location.reload());

window.addEventListener("online", () => {
  failures = 0;
  waitUntil = 0;
  void flush().then(render);
});

startTheme();
render();
void load();

export type ThemePref = "light" | "dark" | "system";
export type Theme = "light" | "dark";

/** Same key and rule as public/theme-init.js, which applies the theme before first paint. */
export const KEY = "spark.theme";
export const ORDER: ThemePref[] = ["light", "dark", "system"];
export const next = (p: ThemePref): ThemePref => ORDER[(ORDER.indexOf(p) + 1) % ORDER.length] as ThemePref;
export const resolveWith = (pref: ThemePref, systemDark: boolean): Theme =>
  pref === "system" ? (systemDark ? "dark" : "light") : pref;

const listeners = new Set<() => void>();
const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

export function preference(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply() {
  const theme = resolveWith(preference(), systemDark());
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  listeners.forEach((f) => f());
}

export function setPreference(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
  apply();
}

export function subscribe(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

let started = false;

/** Follow the OS while on "system", and keep other open tabs in step with a change made here. */
export function startTheme() {
  if (started) return;
  started = true;
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => preference() === "system" && apply());
  window.addEventListener("storage", (e) => e.key === KEY && apply());
  apply();
}

/** Everything that decides the page's markup. While it is unchanged only the live numbers are rewritten. */
export type Screen = { view: string; lang: string; theme: string; offline: boolean; vehicle: string | undefined; appActive?: boolean };

export const screenKey = (s: Screen): string => JSON.stringify([s.view, s.lang, s.theme, s.offline, s.vehicle ?? null, s.appActive ?? false]);

/** Drawn with shapes and animated by the stylesheet: no library, no inline style, nothing the page's CSP refuses. */
const wheel = (x: number) =>
  `<g transform="translate(${x} 140)"><circle r="17" class="tyre"/><g class="spin"><rect x="-2" y="-9" width="4" height="18" rx="2" class="tyre"/><rect x="-9" y="-2" width="18" height="4" rx="2" class="tyre"/><circle r="5" class="hub"/></g></g>`;

const dashes = Array.from({ length: 6 }, (_, i) => `<rect x="${i * 80 - 40}" y="158" width="36" height="5" rx="2.5"/>`).join("");

export const TRUCK = `<svg class="art truck-art" viewBox="0 0 320 170" aria-hidden="true">
  <g class="rings"><circle cx="214" cy="42" r="30"/><circle cx="214" cy="42" r="30"/><circle cx="214" cy="42" r="30"/></g>
  <g class="pin"><circle cx="214" cy="42" r="12" class="accent"/><circle cx="214" cy="42" r="4.5" class="white"/></g>
  <g class="gusts"><rect x="22" y="84" width="30" height="4" rx="2"/><rect x="34" y="102" width="20" height="4" rx="2"/><rect x="14" y="118" width="26" height="4" rx="2"/></g>
  <g class="bob">
    <rect x="66" y="128" width="190" height="8" rx="4" class="tyre"/>
    <rect x="70" y="62" width="118" height="70" rx="8" class="body"/>
    <rect x="70" y="100" width="118" height="8" class="stripe"/>
    <rect x="192" y="80" width="58" height="52" rx="8" class="cab"/>
    <rect x="214" y="88" width="28" height="20" rx="4" class="glass"/>
    ${wheel(104)}${wheel(224)}
  </g>
  <rect x="0" y="152" width="320" height="2" rx="1" class="ground"/>
  <g class="dashes">${dashes}</g>
</svg>`;

export const BEACON = `<div class="beacon" aria-hidden="true"><span></span><span></span><span></span><i></i></div>`;

export const TICK = `<svg class="art tick-art" viewBox="0 0 120 120" aria-hidden="true">
  <circle cx="60" cy="60" r="44" class="tick-glow"/>
  <circle cx="60" cy="60" r="44" class="tick-ring" pathLength="100"/>
  <path d="M42 62 L54 74 L80 46" class="tick-mark" pathLength="100"/>
</svg>`;

const icon = (d: string) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICON = {
  pin: icon("M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"),
  shield: icon("M12 3 5 6v5c0 4.4 2.9 8.3 7 10 4.1-1.7 7-5.6 7-10V6l-7-3Zm-3 9 2 2 4-4"),
  alert: icon("M12 4 2.5 20h19L12 4Zm0 6v4m0 3v.01"),
  offline: icon("M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.6m4.8-.3A10 10 0 0 1 19 13M12 20h.01"),
};

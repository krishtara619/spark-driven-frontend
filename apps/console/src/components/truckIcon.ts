/** A side-on lorry for the map, in the colour of its state; `left` mirrors it. Drawn here so the console ships no image file. */
export function truckSvg(body: string, cab: string, left = false): string {
  const wheel = (x: number) => `<circle cx="${x}" cy="33" r="5.5" fill="#111827" stroke="#fff"/><circle cx="${x}" cy="33" r="2.2" fill="#cbd5e1"/>`;
  const ribs = [10, 16, 22, 28, 34].map((x) => `<path d="M${x} 9v18" stroke="#000" stroke-opacity=".18"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="84" viewBox="0 0 64 42"><g${left ? ' transform="translate(64 0) scale(-1 1)"' : ""}>
<ellipse cx="32" cy="38.5" rx="27" ry="2.5" fill="#000" opacity=".3"/>
<rect x="5" y="28" width="54" height="4" rx="1" fill="#1f2937" stroke="#fff"/>
<rect x="4" y="6" width="36" height="23" rx="2" fill="${body}" stroke="#fff" stroke-width="1.5"/>${ribs}
<path d="M4 12h36" stroke="#fff" stroke-opacity=".35"/>
<path d="M42 29V14a2 2 0 0 1 2-2h8.5a3 3 0 0 1 2.6 1.5l4 7.2a3 3 0 0 1 .4 1.5V29z" fill="${cab}" stroke="#fff" stroke-width="1.5"/>
<path d="M46 15h6.3l3.4 6.2H46z" fill="#bae6fd"/>
<rect x="57.5" y="24" width="2.5" height="2.5" rx=".6" fill="#fde047"/>
${wheel(13)}${wheel(27)}${wheel(50)}
</g></svg>`;
}

export const TRUCKS = {
  "truck-free": truckSvg("#10b981", "#047857"),
  "truck-busy": truckSvg("#94a3b8", "#475569"),
} as const;

export const TRIP_TRUCKS = {
  "trip-truck": truckSvg("#2563eb", "#1d4ed8"),
  "trip-truck-left": truckSvg("#2563eb", "#1d4ed8", true),
} as const;

export function loadIcon(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

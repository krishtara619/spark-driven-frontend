export type Fix = { lat: number; lon: number; at: string; accuracy_m?: number; speed_kmh?: number; battery_pct?: number };

export const MAX_BUFFER = 500;

/** Fixes waiting to be sent. Persisted so a reload, a lost signal or a killed tab loses nothing;
 * when full the oldest go first — the newest position is the one that matters. */
export class FixBuffer {
  private fixes: Fix[];

  constructor(
    private readonly store: Pick<Storage, "getItem" | "setItem" | "removeItem">,
    private readonly key: string,
    private readonly max = MAX_BUFFER,
  ) {
    this.fixes = this.load();
  }

  get size() {
    return this.fixes.length;
  }

  push(fix: Fix) {
    this.fixes.push(fix);
    if (this.fixes.length > this.max) this.fixes.splice(0, this.fixes.length - this.max);
    this.save();
  }

  peek(n: number): Fix[] {
    return this.fixes.slice(0, n);
  }

  /** Drop the first n after the server accepted them. Fixes pushed meanwhile stay. */
  drop(n: number) {
    this.fixes.splice(0, n);
    this.save();
  }

  clear() {
    this.fixes = [];
    this.store.removeItem(this.key);
  }

  private load(): Fix[] {
    try {
      const raw = JSON.parse(this.store.getItem(this.key) ?? "[]");
      return Array.isArray(raw) ? raw.slice(-this.max) : [];
    } catch {
      return [];
    }
  }

  private save() {
    try {
      this.store.setItem(this.key, JSON.stringify(this.fixes));
    } catch {
      /* storage full or blocked: keep going in memory */
    }
  }
}

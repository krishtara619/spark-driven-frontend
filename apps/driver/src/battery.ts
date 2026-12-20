type Battery = { level: number };
type Source = { getBattery?: () => Promise<Battery> };

/** A whole percentage, or nothing when the browser gives something else. */
export const percent = (level: unknown): number | undefined =>
  typeof level === "number" && level >= 0 && level <= 1 ? Math.round(level * 100) : undefined;

/** The phone's battery, live. Browsers without it (iPhone, Firefox) simply send none. */
export async function watchBattery(source: Source): Promise<() => number | undefined> {
  try {
    const battery = await source.getBattery?.();
    return () => percent(battery?.level);
  } catch {
    return () => undefined;
  }
}

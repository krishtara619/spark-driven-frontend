import { current, preference, setPreference, subscribe, type ThemePref } from "@spark/theme";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

import { cx } from "./ui";

const OPTIONS: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

/** The theme actually showing (light | dark), for code that must draw differently, like the map. */
export const useTheme = () => useSyncExternalStore(subscribe, current);

export function ThemeSwitch({ className }: { className?: string }) {
  const pref = useSyncExternalStore(subscribe, preference);
  return (
    <div role="radiogroup" aria-label="Theme" className={cx("flex rounded-lg border border-line p-0.5", className)}>
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={pref === value}
          title={label}
          aria-label={`${label} theme`}
          onClick={() => setPreference(value)}
          className={cx(
            "rounded-md p-1.5 transition focus-visible:outline-2 focus-visible:outline-brand",
            pref === value ? "bg-brand/15 text-brand" : "text-muted hover:text-ink",
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}

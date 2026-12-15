import { current, preference, setPreference, subscribe, type ThemePref } from "@spark/theme";
import { Monitor, Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import { useId, useSyncExternalStore } from "react";

import { cx, SPRING } from "./ui";

const OPTIONS: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];
const FADE_MS = 350;

/** The theme actually showing (light | dark), for code that must draw differently, like the map. */
export const useTheme = () => useSyncExternalStore(subscribe, current);

/** Colours cross-fade for a moment; the class comes off so ordinary hovers stay instant. */
function switchTo(pref: ThemePref) {
  const root = document.documentElement;
  root.classList.add("theme-fade");
  setPreference(pref);
  setTimeout(() => root.classList.remove("theme-fade"), FADE_MS);
}

export function ThemeSwitch({ className }: { className?: string }) {
  const pref = useSyncExternalStore(subscribe, preference);
  const id = useId();
  return (
    <div role="radiogroup" aria-label="Theme" className={cx("flex rounded-lg border border-line bg-panel p-0.5", className)}>
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={pref === value}
          title={label}
          aria-label={`${label} theme`}
          onClick={() => switchTo(value)}
          className={cx(
            "relative rounded-md p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-brand",
            pref === value ? "text-brand" : "text-muted hover:text-ink",
          )}
        >
          {pref === value && <motion.span layoutId={id} className="absolute inset-0 rounded-md bg-brand/15" transition={SPRING} />}
          <Icon className="relative size-4" />
        </button>
      ))}
    </div>
  );
}

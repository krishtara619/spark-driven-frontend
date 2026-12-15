import type { AnimationItem } from "lottie-web";
import { useEffect, useRef } from "react";

import { cx } from "./ui";

/** Each file is its own chunk, fetched with the player only when an animation is on screen. */
const FILES = {
  truck: () => import("../assets/lottie/truck.json"),
  radar: () => import("../assets/lottie/radar.json"),
  success: () => import("../assets/lottie/success.json"),
};
export type LottieName = keyof typeof FILES;

/** The frame shown to someone who asked the system for less motion. */
const STILL: Record<LottieName, number> = { truck: 20, radar: 60, success: 59 };

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Decorative by default; pass `label` when the picture carries meaning. Pauses while off screen. */
export function Lottie({ name, loop = true, label, className }: { name: LottieName; loop?: boolean; label?: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let item: AnimationItem | undefined;
    let gone = false;
    const still = calm();
    const seen = new IntersectionObserver(([entry]) => {
      if (!item || still) return;
      if (entry?.isIntersecting) item.play();
      else item.pause();
    });

    void Promise.all([import("lottie-web/build/player/lottie_light"), FILES[name]()]).then(([player, file]) => {
      if (gone) return;
      item = player.default.loadAnimation({
        container: el,
        renderer: "svg",
        loop,
        autoplay: !still,
        animationData: structuredClone(file.default),
        rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
      });
      if (still) item.goToAndStop(STILL[name], true);
      seen.observe(el);
    });

    return () => {
      gone = true;
      seen.disconnect();
      item?.destroy();
    };
  }, [name, loop]);

  return <div ref={box} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cx("pointer-events-none", className)} />;
}

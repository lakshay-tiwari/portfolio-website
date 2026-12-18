"use client";

import { useEffect } from "react";
import { useFestive } from "./FestiveProvider";

/**
 * Small navbar button that turns the festive theme on or off for this
 * visitor. Only rendered while the festive window/env allows it.
 */
export function FestiveToggle() {
  const { enabled, available, setEnabled } = useFestive();

  // The toggle mounts after hydration and widens the navbar's right cluster;
  // a resize event makes the navbar re-measure its sliding pill indicator.
  useEffect(() => {
    if (available) window.dispatchEvent(new Event("resize"));
  }, [available]);

  if (!available) return null;

  const label = enabled ? "Turn off festive theme" : "Turn on festive theme";

  return (
    <button
      type="button"
      aria-pressed={enabled}
      aria-label={label}
      title={label}
      onClick={() => setEnabled(!enabled)}
      className={`festive-toggle inline-flex items-center justify-center w-7 h-7 rounded-full border text-sm leading-none transition-colors duration-200 cursor-pointer select-none shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0b1220] ${
        enabled
          ? "bg-sky-100/90 border-sky-300/80 dark:bg-sky-400/15 dark:border-sky-300/40"
          : "bg-gray-100/90 border-gray-200/80 dark:bg-white/5 dark:border-white/10 grayscale opacity-70 hover:opacity-100 hover:grayscale-0"
      }`}
    >
      <span aria-hidden="true">❄️</span>
    </button>
  );
}

"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

// Split the cat into its own chunk; it's only fetched after the page is idle.
const PixelCatCompanion = dynamic(
  () => import("./PixelCatCompanion").then((m) => m.PixelCatCompanion),
  { ssr: false },
);

/** Pages (and their sub-pages) where the cursor-following cat would get in the way (the game boards). */
const HIDDEN_ON = ["/games"];

/**
 * The cat is decoration, so it mounts only once the browser is idle after load.
 * That keeps its sprite request and animation loop off the critical path for
 * first paint (LCP) and early interactions (INP).
 */
export function RouteAwareCompanion() {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const mount = () => {
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(() => setReady(true), { timeout: 3000 });
      } else {
        timeoutId = setTimeout(() => setReady(true), 1500);
      }
    };

    if (document.readyState === "complete") mount();
    else window.addEventListener("load", mount, { once: true });

    return () => {
      window.removeEventListener("load", mount);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, []);

  if (!ready || HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <PixelCatCompanion />;
}

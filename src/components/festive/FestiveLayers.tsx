"use client";

import dynamic from "next/dynamic";

/**
 * Decorative festive layers. Mounted by FestiveProvider only while festive
 * mode is on, and each layer is its own lazily loaded chunk, so nothing here
 * is downloaded when festive mode is off.
 */
const SnowCanvas = dynamic(() => import("./SnowCanvas"), { ssr: false });
const PawPrints = dynamic(() => import("./PawPrints"), { ssr: false });

export function FestiveLayers() {
  return (
    <>
      <SnowCanvas />
      <PawPrints />
    </>
  );
}

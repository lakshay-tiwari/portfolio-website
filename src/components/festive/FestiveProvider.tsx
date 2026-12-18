"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  FESTIVE_ATTR,
  getFestiveEnvMode,
  isFestiveAvailable,
  writeFestiveStorage,
} from "@/lib/festive";
import { FestiveLayers } from "./FestiveLayers";

type FestiveContextValue = {
  /** Festive mode is currently showing. */
  enabled: boolean;
  /** The window/env allow festive mode, so the visitor toggle is shown. */
  available: boolean;
  setEnabled: (next: boolean) => void;
};

const FestiveContext = createContext<FestiveContextValue>({
  enabled: false,
  available: false,
  setEnabled: () => {},
});

export function useFestive() {
  return useContext(FestiveContext);
}

/**
 * The <head> script has already decided and set <html data-festive="on">
 * before paint. This provider only reads that result after hydration (so the
 * server and client render the same markup) and owns later toggles.
 */
export function FestiveProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    // Sync from the DOM attribute the inline head script set before paint.
    setEnabledState(document.documentElement.dataset[FESTIVE_ATTR] === "on");
    setAvailable(isFestiveAvailable(Date.now(), getFestiveEnvMode()));
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    const root = document.documentElement;
    if (next) root.setAttribute(`data-${FESTIVE_ATTR}`, "on");
    else root.removeAttribute(`data-${FESTIVE_ATTR}`);
    writeFestiveStorage(next ? "on" : "off");
    setEnabledState(next);
  }, []);

  const value = useMemo(() => ({ enabled, available, setEnabled }), [enabled, available, setEnabled]);

  return (
    <FestiveContext.Provider value={value}>
      {children}
      {enabled && <FestiveLayers />}
    </FestiveContext.Provider>
  );
}

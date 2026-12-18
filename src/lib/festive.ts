/**
 * Festive 2026 (Christmas / New Year) configuration and logic.
 *
 * This is a temporary, removable layer. The site reverts on its own after the
 * window ends; see the PR "Removal plan" for the clean-up steps.
 *
 * Resolution order (first match wins):
 *   1. NEXT_PUBLIC_FESTIVE=off        -> off (hard kill switch, nothing renders)
 *   2. ?festive=on | ?festive=off     -> that value, this page view only
 *   3. outside window (and env auto)  -> off
 *   4. localStorage "festive-2026"    -> "off" disables, anything else is on
 */

export type FestiveEnvMode = "on" | "off" | "auto";

/** 2026-12-15 00:00:00 IST */
export const FESTIVE_START_MS = Date.parse("2026-12-15T00:00:00+05:30");
/** 2027-01-10 23:59:59 IST */
export const FESTIVE_END_MS = Date.parse("2027-01-10T23:59:59+05:30");

export const FESTIVE_STORAGE_KEY = "festive-2026";
export const FESTIVE_QUERY_PARAM = "festive";
export const FESTIVE_ATTR = "festive";

export function getFestiveEnvMode(): FestiveEnvMode {
  const raw = (process.env.NEXT_PUBLIC_FESTIVE ?? "auto").trim().toLowerCase();
  return raw === "on" || raw === "off" ? raw : "auto";
}

export function isInFestiveWindow(nowMs: number): boolean {
  return nowMs >= FESTIVE_START_MS && nowMs <= FESTIVE_END_MS;
}

/** True when the window/env allow festive mode (this is when the toggle exists). */
export function isFestiveAvailable(nowMs: number, mode: FestiveEnvMode = getFestiveEnvMode()): boolean {
  if (mode === "off") return false;
  return mode === "on" || isInFestiveWindow(nowMs);
}

export function readFestiveQuery(search: string): "on" | "off" | null {
  try {
    const value = new URLSearchParams(search).get(FESTIVE_QUERY_PARAM);
    return value === "on" || value === "off" ? value : null;
  } catch {
    return null;
  }
}

export function readFestiveStorage(): string | null {
  try {
    return window.localStorage.getItem(FESTIVE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeFestiveStorage(value: "on" | "off"): void {
  try {
    window.localStorage.setItem(FESTIVE_STORAGE_KEY, value);
  } catch {
    /* storage unavailable (private mode, quota, disabled): ignore */
  }
}

export function resolveFestive(input: {
  nowMs: number;
  mode: FestiveEnvMode;
  query: "on" | "off" | null;
  stored: string | null;
}): boolean {
  if (input.mode === "off") return false;
  if (input.query) return input.query === "on";
  if (!isFestiveAvailable(input.nowMs, input.mode)) return false;
  return input.stored !== "off";
}

/**
 * Tiny blocking script for <head>. It mirrors resolveFestive() and sets
 * <html data-festive="on"> before first paint, so there is no flash.
 * Returns null under the kill switch so not even the script ships.
 */
export function festiveHeadScript(): string | null {
  const mode = getFestiveEnvMode();
  if (mode === "off") return null;
  return `(function(){try{var m=${JSON.stringify(mode)},s=${FESTIVE_START_MS},e=${FESTIVE_END_MS},n=Date.now(),q=null,v=null,on;try{q=new URLSearchParams(location.search).get(${JSON.stringify(FESTIVE_QUERY_PARAM)})}catch(_){}if(q==="on"||q==="off"){on=q==="on"}else if(!(m==="on"||(n>=s&&n<=e))){on=!1}else{try{v=localStorage.getItem(${JSON.stringify(FESTIVE_STORAGE_KEY)})}catch(_){}on=v!=="off"}if(on)document.documentElement.setAttribute("data-${FESTIVE_ATTR}","on")}catch(_){}})();`;
}

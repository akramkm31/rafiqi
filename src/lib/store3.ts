"use client";

import { useCallback, useEffect, useState } from "react";
import { prepareStorage, readKept, writeKept } from "@/lib/keep";

/**
 * Two small stores of this device, both under the rules of lib/keep.ts: the demonstration of the companion journey
 * (sample companions, nothing is sent), and the card to show (address, person to call).
 */
export type Checkin = "done" | "noreply";
export interface RafiqState {
  stage: "none" | "request" | "proposals" | "matched";
  request?: { faculty: string; langs: string[]; arrival: string };
  companionId?: string;
  matchedAt?: string;
  checkins: Partial<Record<"J0" | "J1" | "J3", Checkin>>;
  messages: { from: "me" | "them"; text: string; at: string }[];
}
export interface Demo3 { rafiq: RafiqState }
export interface Safety { addressAr?: string; contactName?: string; contactPhone?: string; savedAt?: string }

const emptyDemo: Demo3 = { rafiq: { stage: "none", checkins: {}, messages: [] } };
const emptySafety: Safety = {};

function useKept<T extends object>(key: string, empty: T) {
  const load = useCallback((): T => {
    prepareStorage();
    try { return { ...empty, ...(JSON.parse(readKept(key) ?? "{}") as Partial<T>) }; } catch { return empty; }
  }, [key, empty]);
  // Read once on mount: the component must render only after hydration.
  const [value, setValue] = useState<T>(load);
  const update = useCallback((fn: (d: T) => T) => {
    setValue((cur) => { const next = fn(cur); writeKept(key, JSON.stringify(next)); return next; });
  }, [key]);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === key) setValue(load()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, load]);
  return [value, update] as const;
}

export const useDemo = () => useKept("rafiqi.demo.v1", emptyDemo);
/** Kept on the device only with the "location" consent, and for six months at most. */
export const useSafety = () => useKept("rafiqi.safety.v1", emptySafety);

export const nowIso = () => new Date().toISOString();

/** Sample companions. NOT real people: always shown with an "Exemple" badge. */
export const DEMO_COMPANIONS = [
  { id: "c1", name: "Sara", faculty: "Informatique", langs: ["ar", "fr", "en"] },
  { id: "c2", name: "Mehdi", faculty: "Sciences de l'ingénieur", langs: ["ar", "fr"] },
  { id: "c3", name: "Imane", faculty: "Économie et gestion", langs: ["ar", "fr", "en"] },
];

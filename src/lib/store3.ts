"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * DEMONSTRATION STORE (no server yet).
 * Help tickets, the companion journey, safety details and the back-office's places all live in this
 * browser. The student app and /admin read the same store, which lets the whole loop be tested on one
 * device. In production this becomes a real database with roles and an audit log.
 */
export type TicketKind = "help" | "sos";
export type TicketStatus = "sent" | "read" | "answered" | "closed";

export interface Ticket {
  id: string;
  kind: TicketKind;
  category: string;
  message: string;
  status: TicketStatus;
  urgent: boolean;
  createdAt: string;
  who?: string;
  /** Only present if the student pressed "share my position" (explicit action). */
  position?: { lat: number; lon: number };
  thread: { from: "student" | "team"; text: string; at: string }[];
}

export type Checkin = "done" | "noreply";
export interface RafiqState {
  stage: "none" | "request" | "proposals" | "matched";
  request?: { faculty: string; langs: string[]; arrival: string };
  companionId?: string;
  matchedAt?: string;
  checkins: Partial<Record<"J0" | "J1" | "J3", Checkin>>;
  messages: { from: "me" | "them"; text: string; at: string }[];
}

export interface Safety { addressAr?: string; contactName?: string; contactPhone?: string }

export interface BoPlace {
  id: string;
  name: string;
  category: string;
  addressAr: string;
  hours: string;
  accessibility: string;
  languages: string;
  docs: string;
  source: string;
  verifiedAt: string; // YYYY-MM-DD
  published: boolean;
}

export interface Demo3 {
  tickets: Ticket[];
  rafiq: RafiqState;
  safety: Safety;
  places: BoPlace[];
  login: { fails: number; until?: number };
  /** Back-office journal (who did what). Immutable in production. */
  audit: { at: string; action: string }[];
}

export const DEMO_KEY = "rafiqi.demo.v1";
export const emptyDemo: Demo3 = {
  tickets: [], rafiq: { stage: "none", checkins: {}, messages: [] }, safety: {}, places: [], login: { fails: 0 }, audit: [],
};

export function loadDemo(): Demo3 {
  if (typeof window === "undefined") return emptyDemo;
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? { ...emptyDemo, ...(JSON.parse(raw) as Partial<Demo3>) } : emptyDemo;
  } catch {
    return emptyDemo;
  }
}
export function saveDemo(d: Demo3) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch { /* storage full or blocked */ }
}

/** Hook: read once on mount (component must render only after hydration), write through on every change. */
export function useDemo() {
  const [demo, setDemo] = useState<Demo3>(() => loadDemo());
  const update = useCallback((fn: (d: Demo3) => Demo3) => {
    setDemo((cur) => { const next = fn(cur); saveDemo(next); return next; });
  }, []);
  // Another tab (for example /admin answering a help request) changed the store: follow it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === DEMO_KEY) setDemo(loadDemo()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return [demo, update] as const;
}

export const nowIso = () => new Date().toISOString();
export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Sample companions. NOT real people: always shown with an "Exemple" badge. */
export const DEMO_COMPANIONS = [
  { id: "c1", name: "Sara", faculty: "Informatique", langs: ["ar", "fr", "en"] },
  { id: "c2", name: "Mehdi", faculty: "Sciences de l'ingénieur", langs: ["ar", "fr"] },
  { id: "c3", name: "Imane", faculty: "Économie et gestion", langs: ["ar", "fr", "en"] },
];

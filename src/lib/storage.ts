import type { Revision } from "@/features/revision/state";
import { LANG_KEY, prepareStorage, readKept, removeKept, writeKept } from "@/lib/keep";
import type { FlowState, Lang, Prefs } from "@/lib/types";

/* What each part of the app keeps. Where it goes (this tab, or this device) is decided in lib/keep.ts. */

const FLOW_KEY = "rafiqi.flow.v1";
const PREFS_KEY = "rafiqi.prefs.v1";

export const defaultPrefs: Prefs = { scale: 100, contrast: false, dyslexia: false, reduceMotion: false, readAloud: false };

const safe = <T,>(fn: () => T): T | undefined => {
  try { return fn(); } catch { return undefined; }
};

export function saveFlow(state: FlowState) {
  if (typeof window === "undefined" || !state.started) return;
  writeKept(FLOW_KEY, JSON.stringify(state));
}

export function loadFlow(): FlowState | undefined {
  if (typeof window === "undefined") return undefined;
  prepareStorage();
  return safe(() => {
    const raw = readKept(FLOW_KEY);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as FlowState;
    if (!s?.profile || !Array.isArray(s.messages) || typeof s.answered !== "object") return undefined;
    // Profiles saved by an older version can lack the list fields, and every screen reads them as arrays.
    const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
    const p = s.profile;
    const profile = { ...p, seeking: list(p.seeking), offering: list(p.offering), access: list(p.access), accessPrefs: list(p.accessPrefs) };
    return { ...s, profile, past: Array.isArray(s.past) ? s.past : [], misses: s.misses ?? 0 };
  });
}

export const clearFlow = () => removeKept(FLOW_KEY);

export function loadPrefs(): Prefs {
  if (typeof window === "undefined") return defaultPrefs;
  prepareStorage();
  return safe(() => ({ ...defaultPrefs, ...(JSON.parse(readKept(PREFS_KEY) ?? "{}") as Partial<Prefs>) })) ?? defaultPrefs;
}
export const savePrefs = (p: Prefs) => { writeKept(PREFS_KEY, JSON.stringify(p)); };

/* ───────── Dashboard (page 02) state: journey progress ───────── */

const DASH_KEY = "rafiqi.dash.v1";

export interface DashState {
  done: string[];
  skipped: string[];
  phrase: number;
}
export const defaultDash: DashState = { done: [], skipped: [], phrase: 0 };

export function loadDash(): DashState {
  if (typeof window === "undefined") return defaultDash;
  return safe(() => {
    prepareStorage();
    const raw = readKept(DASH_KEY);
    if (!raw) return defaultDash;
    return { ...defaultDash, ...(JSON.parse(raw) as Partial<DashState>) };
  }) ?? defaultDash;
}

export const saveDash = (d: DashState) => { writeKept(DASH_KEY, JSON.stringify(d)); };

/* ───────── Hub (map, alerts, calendar, professors…): what the user added or marked ───────── */

const HUB_KEY = "rafiqi.hub.v1";

export type ExamKind = "written" | "practical" | "oral" | "other";
/** `end`, `place` and `kind` are given for exams only; no kind means a written exam. */
export interface HubEvent { id: string; date: string; time?: string; end?: string; place?: string; kind?: ExamKind; type: "class" | "exam" | "deadline" | "sport" | "culture" | "academic"; title: string }
export interface HubProf { id: string; name: string; dept: string; role?: string; email: string }
export interface HubState {
  read: string[];
  favs: string[];
  joined: string[];
  events: HubEvent[];
  profs: HubProf[];
  showDemo: boolean;
  /** "Mes révisions": free time and sessions. The exams are in `events`, the modules in the grade simulator. */
  revision?: Revision;
}
export const defaultHub: HubState = { read: [], favs: [], joined: [], events: [], profs: [], showDemo: true };

export function loadHub(): HubState {
  if (typeof window === "undefined") return defaultHub;
  return safe(() => {
    prepareStorage();
    const raw = readKept(HUB_KEY);
    return raw ? { ...defaultHub, ...(JSON.parse(raw) as Partial<HubState>) } : defaultHub;
  }) ?? defaultHub;
}
export const saveHub = (h: HubState) => { writeKept(HUB_KEY, JSON.stringify(h)); };

export { LANG_KEY };
export const saveLang = (l: Lang) => { safe(() => localStorage.setItem(LANG_KEY, l)); };

export function detectLang(): Lang {
  if (typeof navigator === "undefined") return "fr";
  const saved = safe(() => localStorage.getItem(LANG_KEY));
  if (saved === "ar" || saved === "en" || saved === "fr") return saved;
  const l = (navigator.language || "fr").toLowerCase();
  if (l.startsWith("ar")) return "ar";
  if (l.startsWith("en")) return "en";
  return "fr";
}

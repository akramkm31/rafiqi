import { loadAccount } from "@/lib/account";
import type { FlowState, Lang, Prefs } from "@/lib/types";

/** Saved for good once the person has an account (until they log out), or agreed to it; otherwise for this tab only. */
export const keeps = (consent: boolean) => consent || (loadAccount()?.status ?? "visitor") !== "visitor";

const FLOW_KEY = "rafiqi.flow.v1";
const PREFS_KEY = "rafiqi.prefs.v1";

export const defaultPrefs: Prefs = { scale: 100, contrast: false, dyslexia: false, reduceMotion: false, readAloud: false };

const safe = <T,>(fn: () => T): T | undefined => {
  try { return fn(); } catch { return undefined; }
};

/**
 * Privacy rule from the brief: nothing is stored "for real" before the user consents.
 * Without consent the progress only lives in sessionStorage (this tab). With consent it goes to
 * localStorage. Nothing leaves the device in this version.
 */
export function saveFlow(state: FlowState) {
  if (typeof window === "undefined" || !state.started) return;
  const payload = JSON.stringify(state);
  safe(() => {
    if (keeps(state.profile.consent)) {
      localStorage.setItem(FLOW_KEY, payload);
      sessionStorage.removeItem(FLOW_KEY);
    } else {
      sessionStorage.setItem(FLOW_KEY, payload);
      localStorage.removeItem(FLOW_KEY);
    }
  });
}

export function loadFlow(): FlowState | undefined {
  if (typeof window === "undefined") return undefined;
  return safe(() => {
    const raw = localStorage.getItem(FLOW_KEY) ?? sessionStorage.getItem(FLOW_KEY);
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

export function clearFlow() {
  safe(() => { localStorage.removeItem(FLOW_KEY); sessionStorage.removeItem(FLOW_KEY); });
}

export function loadPrefs(): Prefs {
  if (typeof window === "undefined") return defaultPrefs;
  return safe(() => ({ ...defaultPrefs, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>) })) ?? defaultPrefs;
}
export function savePrefs(p: Prefs) {
  safe(() => localStorage.setItem(PREFS_KEY, JSON.stringify(p)));
}

/* ───────── Dashboard (page 02) state: journey progress and what a rafiq may see ───────── */

const DASH_KEY = "rafiqi.dash.v1";

export interface DashState {
  done: string[];
  skipped: string[];
  share: { name: boolean; place: boolean; field: boolean; needs: boolean };
  phrase: number;
}
export const defaultDash: DashState = {
  done: [], skipped: [], phrase: 0,
  // Defaults are the least-sharing sensible ones; needs are ALWAYS off until the user turns them on.
  share: { name: true, place: true, field: true, needs: false },
};

export function loadDash(): DashState {
  if (typeof window === "undefined") return defaultDash;
  return safe(() => {
    const raw = localStorage.getItem(DASH_KEY) ?? sessionStorage.getItem(DASH_KEY);
    if (!raw) return defaultDash;
    const d = JSON.parse(raw) as Partial<DashState>;
    return { ...defaultDash, ...d, share: { ...defaultDash.share, ...(d.share ?? {}) } };
  }) ?? defaultDash;
}

/** Same privacy rule as the onboarding: session storage until the user consented. */
export function saveDash(d: DashState, consent: boolean) {
  safe(() => {
    const raw = JSON.stringify(d);
    if (keeps(consent)) { localStorage.setItem(DASH_KEY, raw); sessionStorage.removeItem(DASH_KEY); }
    else { sessionStorage.setItem(DASH_KEY, raw); localStorage.removeItem(DASH_KEY); }
  });
}

/* ───────── Hub (map, alerts, calendar, professors…): what the user added or marked ───────── */

const HUB_KEY = "rafiqi.hub.v1";

export interface HubEvent { id: string; date: string; time?: string; type: "class" | "exam" | "deadline" | "sport" | "culture" | "academic"; title: string }
export interface HubProf { id: string; name: string; dept: string; role?: string; email: string }
export interface HubState {
  read: string[];
  favs: string[];
  joined: string[];
  events: HubEvent[];
  profs: HubProf[];
  showDemo: boolean;
}
export const defaultHub: HubState = { read: [], favs: [], joined: [], events: [], profs: [], showDemo: true };

export function loadHub(): HubState {
  if (typeof window === "undefined") return defaultHub;
  return safe(() => {
    const raw = localStorage.getItem(HUB_KEY) ?? sessionStorage.getItem(HUB_KEY);
    return raw ? { ...defaultHub, ...(JSON.parse(raw) as Partial<HubState>) } : defaultHub;
  }) ?? defaultHub;
}
export function saveHub(h: HubState, consent: boolean) {
  safe(() => {
    const raw = JSON.stringify(h);
    if (keeps(consent)) { localStorage.setItem(HUB_KEY, raw); sessionStorage.removeItem(HUB_KEY); }
    else { sessionStorage.setItem(HUB_KEY, raw); localStorage.removeItem(HUB_KEY); }
  });
}

export const LANG_KEY = "rafiqi.lang";
export const saveLang = (l: Lang) => { safe(() => localStorage.setItem(LANG_KEY, l)); };

/** Not the current person's: the device's language, and the accounts other people saved on this device. */
const NOT_MINE = new Set([LANG_KEY, "rafiqi.saved.v1"]);
/** Every key of the current person. Found by prefix, so a new feature's data can't be forgotten. */
const myKeys = (s: Storage) => Object.keys(s).filter((k) => k.startsWith("rafiqi.") && !NOT_MINE.has(k));

/** "Delete my data": everything My Rafiqi keeps on this device for the current person. */
export function clearAll() {
  for (const s of [() => localStorage, () => sessionStorage]) safe(() => { for (const k of myKeys(s())) s().removeItem(k); });
}

/** "Export my data": the same keys, readable. */
export function exportAll(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const s of [() => sessionStorage, () => localStorage]) safe(() => {
    for (const k of myKeys(s())) { const raw = s().getItem(k)!; out[k] = safe(() => JSON.parse(raw) as unknown) ?? raw; }
  });
  return out;
}

export function detectLang(): Lang {
  if (typeof navigator === "undefined") return "fr";
  const saved = safe(() => localStorage.getItem(LANG_KEY));
  if (saved === "ar" || saved === "en" || saved === "fr") return saved;
  const l = (navigator.language || "fr").toLowerCase();
  if (l.startsWith("ar")) return "ar";
  if (l.startsWith("en")) return "en";
  return "fr";
}

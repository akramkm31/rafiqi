import type { Module } from "@/features/hub/grades";
import { examId, revisionOf } from "@/features/revision/state";
import { choices, isGranted, PURPOSES, type Purpose } from "@/lib/consents";
import { readKept, setConsent, writeKept } from "@/lib/keep";
import type { DashState, HubState } from "@/lib/storage";
import type { Prefs, Space } from "@/lib/types";

/**
 * The pages of the film design read and write under a few names of their own. Each name is tied here to what the app
 * already keeps, so nothing a student wrote before is lost, and every rule of lib/keep.ts (consents, erasing) holds.
 */
export interface Links {
  dash: DashState; setDash: (p: Partial<DashState>) => void;
  hub: HubState; setHub: (p: Partial<HubState>) => void;
  prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void;
  look: Look; setLook: (l: Look) => void;
  /** The student's own space (features/space): only the home page and its questions use it. */
  space?: SpaceDraft; setSpace?: (d: SpaceDraft) => void;
}
export interface SpaceDraft {
  space: Space;
  city?: string;
  /** The city comes from the student card: it is not asked. */
  known?: boolean;
  /** The question on the screen. */
  at?: string;
  /** The home page follows these answers. */
  ready?: boolean;
  /** The last answer was given, or the person goes in without answering. */
  done?: boolean;
  none?: boolean;
}
export type Look = "dark" | "light";

const TOOLS = "rafiqi.tools.v1", DISABILITY = "rafiqi.tools.disability.v1", SAFETY = "rafiqi.safety.v1", FILM = "rafiqi.film.v1";
type Bag = Record<string, unknown>;
const bag = (key: string): Bag => { try { return (JSON.parse(readKept(key) ?? "{}") as Bag | null) ?? {}; } catch { return {}; } };
const put = (key: string, patch: Bag) => { writeKept(key, JSON.stringify({ ...bag(key), ...patch })); };
const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const id = () => Math.random().toString(36).slice(2, 9);

type Door = { read: (l: Links) => unknown; write: (l: Links, v: never) => void };
const door = <T,>(read: (l: Links) => unknown, write: (l: Links, v: T) => void): Door => ({ read, write: write as Door["write"] });

interface Study { weight: number; modules: Module[]; hub: Pick<HubState, "events" | "revision">; skills: unknown[]; profs: HubState["profs"]; ori?: number[] }
interface Campus { events: HubState["events"]; demo: boolean; read: string[]; hours: { id?: string; w: string; h: number }[]; course: string }
interface Outings { fav: string[]; likes: string[]; going: string[] }
interface Access { needs: string[]; file: number[]; aids: string[]; detail: string; ready: boolean }
interface Work { pro: Record<string, { v: string; a: string }>; ads: { id?: string; n: string; d: string; k: string }[] }
interface Line { l: string[]; n: number; i: 0 | 1; id?: string }
interface Card { a?: string; n?: string; p?: string }

const isPlan = (e: { id: string }) => list<Module>(bag(TOOLS).grades).some((m) => examId(m.id) === e.id);

const DOORS: Record<string, Door> = {
  "rafiqi-preview-space": door<SpaceDraft>((l) => l.space ?? {}, (l, v) => l.setSpace?.(v)),
  "rafiqi-preview-dash": door<DashState>((l) => l.dash, (l, v) => l.setDash({ done: v.done, skipped: v.skipped })),
  "rafiqi-preview-a11y": door<{ scale?: Prefs["scale"]; hc?: boolean; dys?: boolean; rm?: boolean; mode?: Look }>(
    ({ prefs: p, look }) => ({ scale: p.scale, hc: p.contrast, dys: p.dyslexia, rm: p.reduceMotion, mode: look }),
    (l, v) => { l.setPrefs({ scale: v.scale ?? 100, contrast: !!v.hc, dyslexia: !!v.dys, reduceMotion: !!v.rm }); l.setLook(v.mode ?? "dark"); }),
  "rafiqi-preview-study": door<Study>(
    ({ hub }) => { const t = bag(TOOLS); return { weight: t.gradeWeight ?? 60, modules: list(t.grades), skills: list(t.skills), hub: { events: hub.events, revision: revisionOf(hub) }, profs: hub.profs, ori: bag(FILM).ori }; },
    (l, v) => { put(TOOLS, { gradeWeight: v.weight, grades: v.modules, skills: v.skills }); if (v.ori) put(FILM, { ori: v.ori }); l.setHub({ events: v.hub.events, revision: v.hub.revision, profs: v.profs }); }),
  "rafiqi-preview-campus": door<Campus>(
    ({ hub }) => { const t = bag(TOOLS); return { events: hub.events.filter((e) => !isPlan(e)), demo: hub.showDemo, read: hub.read, hours: list<{ id: string; what: string; hours: number }>(t.volunteer).map((x) => ({ id: x.id, w: x.what, h: x.hours })), course: t.courseLang ?? "" }; },
    (l, v) => { put(TOOLS, { volunteer: v.hours.map((x) => ({ id: x.id ?? id(), what: x.w, hours: x.h })), courseLang: v.course }); l.setHub({ events: [...l.hub.events.filter(isPlan), ...v.events], showDemo: v.demo, read: v.read }); }),
  "rafiqi-preview-out": door<Outings & Bag>(
    ({ hub }) => ({ ...(bag(FILM).out as Bag | undefined), fav: hub.favs, going: hub.joined, likes: list(bag(TOOLS).clubs) }),
    (l, { fav, going, likes, ...rest }) => { put(FILM, { out: rest }); put(TOOLS, { clubs: likes }); l.setHub({ favs: fav, joined: going }); }),
  "rafiqi-preview-me": door<{ c: Partial<Record<Purpose, { g: boolean }>> }>(
    () => { const now = choices(); return { t: [], c: Object.fromEntries(PURPOSES.filter((p) => now[p]).map((p) => [p, { g: isGranted(now, p), at: now[p]!.at }])) }; },
    (_, v) => { const now = choices(); for (const p of PURPOSES) { const a = v.c[p]; if (a && (!now[p] || isGranted(now, p) !== a.g)) void setConsent(p, a.g); } }),
  "rafiqi-preview-card": door<Card>(
    () => { const s = bag(SAFETY); return { a: s.addressAr, n: s.contactName, p: s.contactPhone }; },
    (_, v) => put(SAFETY, { addressAr: v.a || undefined, contactName: v.n || undefined, contactPhone: v.p || undefined, savedAt: new Date().toISOString() })),
  "rafiqi-preview-access": door<Access>(
    () => { const d = bag(DISABILITY), a = d.accommodation as { aids?: string[]; detail?: string; ready?: boolean } | null | undefined; return { needs: list(d.needs), file: list(d["disability.file"]), aids: list(a?.aids), detail: a?.detail ?? "", ready: !!a && a.ready !== false }; },
    (_, v) => put(DISABILITY, { needs: v.needs, "disability.file": v.file, accommodation: v.aids.length || v.detail ? { aids: v.aids, detail: v.detail, consent: v.ready, ready: v.ready } : null })),
  "rafiqi-preview-work": door<Work>(
    () => { const t = bag(TOOLS); return { pro: Object.fromEntries(Object.entries((t.profilePro ?? {}) as Record<string, { v: string; aud: string }>).map(([k, x]) => [k, { v: x.v, a: x.aud }])), ads: list<{ id: string; title: string; desc: string; cat: string }>(t.market).map((x) => ({ id: x.id, n: x.title, d: x.desc, k: x.cat })), obs: [] }; },
    (_, v) => put(TOOLS, { profilePro: Object.fromEntries(Object.entries(v.pro).map(([k, x]) => [k, { v: x.v, aud: x.a }])), market: v.ads.map((x) => ({ id: x.id ?? id(), title: x.n, desc: x.d, cat: x.k })) })),
  "rafiqi-preview-budget": door<Line[]>(
    () => list<{ id: string; label: string; amount: number; income: boolean }>(bag(TOOLS).budget).map((x) => ({ id: x.id, l: [x.label, x.label, x.label], n: x.amount, i: x.income ? 1 : 0 })),
    (_, v) => put(TOOLS, { budget: v.map((x) => ({ id: x.id ?? id(), label: x.l[0], amount: x.n, income: !!x.i })) })),
};

const HAND = "rafiqi-preview-hand";
/** The message another page prepared for "I need help". Read once. */
export function takeHand(): { cat: string; msg: string } | undefined {
  const raw = bag(FILM)[HAND];
  if (typeof raw !== "string") return undefined;
  put(FILM, { [HAND]: undefined });
  try { return JSON.parse(raw) as { cat: string; msg: string }; } catch { return undefined; }
}

/** Dark first; the student's own choice after that. */
export const readLook = (): Look => (bag(FILM).look === "light" ? "light" : "dark");
export const keepLook = (look: Look) => { put(FILM, { look }); };

/** What the design calls localStorage and sessionStorage: which one it really is, is decided in lib/keep.ts. */
export function storeOf(links: () => Links) {
  return {
    getItem(key: string): string | null {
      const d = DOORS[key];
      if (d) return JSON.stringify(d.read(links()));
      const v = bag(FILM)[key];
      return typeof v === "string" ? v : null;
    },
    setItem(key: string, value: string) {
      const d = DOORS[key];
      if (d) d.write(links(), JSON.parse(value) as never);
      else put(FILM, { [key]: value });
    },
    // The design clears one store when it writes the other: there is only one here.
    removeItem(key: string) { if (!DOORS[key]) put(FILM, { [key]: undefined }); },
  };
}

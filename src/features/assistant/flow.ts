import { ACCESS, ACCESS_HELP, ACCESS_NONE, COUNTRIES, FIELDS, OFFERING, SEEKING, WILAYAS, type Option } from "@/features/assistant/data";
import { t, type CopyKey } from "@/i18n/copy";
import {
  extractArrival, extractCity, extractCountry, extractField, extractName, extractNext, extractOptions,
  extractOrigin, extractRole,
} from "@/features/assistant/extract";
import type { FlowState, Lang, Message, NextChoice, Profile, Role, StepId } from "@/lib/types";

/* ────────────────────────── Initial state ────────────────────────── */

export const emptyProfile = (language: Lang): Profile => ({
  language, seeking: [], offering: [], access: [], accessPrefs: [], consent: false,
});

export const initialState = (language: Lang): FlowState => ({
  profile: emptyProfile(language), messages: [], answered: {}, started: false, past: [], misses: 0,
});

/* ────────────────────────── Step graph ────────────────────────── */

const REAL_NEEDS = ["vision", "hearing", "mobility", "learning", "health"];

/** Which steps apply to this profile, in order. The state machine decides the flow, never the model. */
export function applicable(p: Profile): StepId[] {
  if (p.role === "explorer") return ["name", "role", "next"];
  const steps: StepId[] = ["name", "role", "origin"];
  if (p.origin === "foreign") steps.push("country", "arrival");
  steps.push("place");
  steps.push(...(p.role === "rafiq" ? (["offering", "seeking"] as const) : (["seeking", "offering"] as const)));
  steps.push("access");
  if (p.access.some((a) => REAL_NEEDS.includes(a))) steps.push("accessHelp");
  steps.push("recap", "next");
  return steps;
}

export function nextStep(s: FlowState): StepId {
  return applicable(s.profile).find((st) => !s.answered[st]) ?? "next";
}

export function progress(s: FlowState): { n: number; total: number; ratio: number } {
  const steps = applicable(s.profile).filter((x) => x !== "next");
  const done = steps.filter((x) => s.answered[x]).length;
  const total = steps.length;
  return { n: Math.min(done + 1, total), total, ratio: s.answered.next ? 1 : done / total };
}

/* ────────────────────────── Labels ────────────────────────── */

export const optLabel = (o: Option, lang: Lang) => o.label[lang];
const find = (list: Option[], id: string) => list.find((o) => o.id === id);

export const cityName = (id: string | undefined, lang: Lang) => {
  if (!id) return undefined;
  const w = WILAYAS.find((x) => x.id === id);
  if (!w) return id.replace(/^custom:/, "");
  return lang === "ar" ? w.ar : w.fr;
};
export const countryName = (id: string | undefined, lang: Lang) => {
  if (!id) return undefined;
  if (id.startsWith("custom:")) return id.slice(7);
  return COUNTRIES.find((c) => c.id === id)?.names[lang] ?? id;
};
export const fieldName = (id: string | undefined, lang: Lang) =>
  id ? FIELDS.find((f) => f.id === id)?.names[lang] ?? id.replace(/^custom:/, "") : undefined;

export function choiceLabel(step: StepId, value: string, lang: Lang): string {
  switch (step) {
    case "role": return t(lang, `o.role.${value}` as CopyKey);
    case "origin": return t(lang, `o.origin.${value}` as CopyKey);
    case "arrival": return t(lang, `o.arrival.${value}` as CopyKey);
    case "next": return t(lang, `o.next.${value}` as CopyKey);
    case "recap": return t(lang, "rc.ok");
    case "seeking": return find(SEEKING, value)?.label[lang] ?? value;
    case "offering": return find(OFFERING, value)?.label[lang] ?? value;
    case "access": return find([...ACCESS, ...ACCESS_NONE], value)?.label[lang] ?? value;
    case "accessHelp": return find(ACCESS_HELP, value)?.label[lang] ?? value;
    default: return value;
  }
}

export const joinList = (ids: string[], step: "seeking" | "offering", lang: Lang) =>
  ids.map((i) => choiceLabel(step, i, lang)).join(", ");

/* ────────────────────────── Message builders ────────────────────────── */

type Draft = Omit<Extract<Message, { from: "assistant" }>, "id">;
const A = (key: CopyKey, vars?: Record<string, string>, strong?: boolean): Draft => ({ from: "assistant", key, vars, strong });

function questionFor(step: StepId, p: Profile): Draft[] {
  const rafiq = p.role === "rafiq";
  switch (step) {
    case "name": return [A("a.hello", undefined, true)];
    case "role": return [A("a.askRole", undefined, true)];
    case "origin": return [A("a.askOrigin", undefined, true)];
    case "country": return [A("a.askCountry", undefined, true)];
    case "arrival": return [A("a.askArrival", undefined, true)];
    case "place": return [A("a.askPlace", undefined, true)];
    case "seeking": return [A(rafiq ? "a.askSeeking.rafiq" : "a.askSeeking.newcomer", undefined, true)];
    case "offering": return [A(rafiq ? "a.askOffering.rafiq" : "a.askOffering.newcomer", undefined, true)];
    case "access": return [A("a.askAccess", undefined, true)];
    case "accessHelp": return [A("a.askAccessHelp", undefined, true)];
    case "recap": return [A("a.askRecap", undefined, true)];
    case "next":
      return p.name ? [A("a.askNext", { name: p.name }, true)] : [A("a.askNextNoName", undefined, true)];
  }
}

/** Small, human acknowledgements for what was *newly* understood. Keeps the tone warm without chatter. */
function acksFor(before: Profile, after: Profile, step: StepId, lang: Lang): Draft[] {
  const out: Draft[] = [];
  const parts: { key: CopyKey; vars?: Record<string, string> }[] = [];
  if (after.name && after.name !== before.name) parts.push({ key: "a.ackName", vars: { name: after.name } });
  if (after.city && after.city !== before.city) parts.push({ key: "a.ackCity", vars: { city: cityName(after.city, lang)! } });
  if (after.country && after.country !== before.country && after.country !== "DZ") {
    parts.push({ key: "a.ackCountry", vars: { country: countryName(after.country, lang)! } });
  }
  if (after.field && after.field !== before.field) parts.push({ key: "a.ackField", vars: { field: fieldName(after.field, lang)! } });
  // One bubble for everything we just understood, like a person would say it.
  if (parts.length) {
    if (parts.length >= 2) parts.push({ key: "a.ackBoth" });
    const [first, ...rest] = parts;
    out.push({ from: "assistant", key: first.key, vars: first.vars, parts: rest });
  }
  if (step === "role" && after.role === "explorer") out.push(A("a.explorer"));
  if (step === "offering" && after.offering.length && after.seeking.length) {
    out.push(A("a.exchange", {
      seek: joinList(after.seeking.slice(0, 2), "seeking", lang),
      offer: joinList(after.offering.slice(0, 2), "offering", lang),
    }));
  }
  if (step === "access" && after.access.includes("private")) out.push(A("a.accessPrivate"));
  if (step === "accessHelp" && after.accessPrefs.length) out.push(A("a.accessApplied"));
  return out;
}

function push(state: FlowState, drafts: Draft[]): Message[] {
  return [...state.messages, ...drafts.map((d, i) => ({ ...d, id: `m${state.messages.length + i}` }) as Message)];
}

type UserDraft =
  | { from: "user"; kind: "text"; text: string }
  | { from: "user"; kind: "choice"; step: StepId; values: string[] };

function pushUser(state: FlowState, m: UserDraft): FlowState {
  return { ...state, messages: [...state.messages, { ...m, id: `m${state.messages.length}` } as Message] };
}

const snapshot = (s: FlowState): FlowState["past"] => {
  const { past, ...rest } = s;
  return [...past, rest].slice(-30);
};

/** After applying an answer: add acknowledgements + the next question. */
function advance(prev: FlowState, next: FlowState, step: StepId): FlowState {
  const ns = nextStep(next);
  const drafts = [...acksFor(prev.profile, next.profile, step, next.profile.language), ...questionFor(ns, next.profile)];
  return { ...next, messages: push(next, drafts), misses: 0 };
}

/* ────────────────────────── Reducer ────────────────────────── */

export type Action =
  | { type: "LOAD"; state: FlowState }
  | { type: "SET_LANG"; lang: Lang }
  | { type: "START"; prefill?: { name?: string; university?: string; field?: string } }
  | { type: "CHOICE"; step: StepId; values: string[] }
  | { type: "FORM_NAME"; name: string }
  | { type: "FORM_COUNTRY"; country: string }
  | { type: "FORM_PLACE"; city?: string; university?: string; field?: string }
  | { type: "TEXT"; text: string }
  | { type: "SKIP" }
  | { type: "BACK" }
  | { type: "EDIT"; step: StepId }
  | { type: "CONSENT"; consent: boolean }
  | { type: "RESET"; lang: Lang };

const cleanCity = (raw: string) => {
  const id = extractCity(raw);
  return id ?? (raw.trim() ? `custom:${raw.trim()}` : undefined);
};

export function reducer(state: FlowState, a: Action): FlowState {
  const lang = state.profile.language;
  switch (a.type) {
    case "LOAD": return a.state;
    case "RESET": return initialState(a.lang);
    case "SET_LANG": return { ...state, profile: { ...state.profile, language: a.lang } };

    case "START": {
      if (state.started) return state;
      // Details read from the student's card (or account) are not asked again.
      const pf = a.prefill;
      const profile = { ...state.profile };
      const answered = { ...state.answered };
      if (pf?.name) { profile.name = pf.name; answered.name = true; }
      if (pf?.university) profile.university = pf.university;
      if (pf?.field) profile.field = extractField(pf.field) ?? `custom:${pf.field}`;
      const s = { ...state, started: true, profile, answered };
      const drafts = [...(pf?.name ? [A("a.ackName", { name: pf.name })] : []), ...questionFor(nextStep(s), s.profile)];
      return { ...s, messages: push(s, drafts) };
    }

    case "CHOICE": {
      const base = { ...state, past: snapshot(state) };
      const p = { ...state.profile };
      const answered = { ...state.answered, [a.step]: true };
      const v = a.values;
      switch (a.step) {
        case "role": p.role = v[0] as Role; break;
        case "origin": {
          const o = v[0] as Profile["origin"];
          p.origin = o;
          if (o === "foreign") {
            if (p.country === "DZ") p.country = undefined;
            answered.country = !!p.country;
            answered.arrival = !!p.arrival;
          } else {
            p.country = o === "algerian" ? "DZ" : undefined;
            p.arrival = undefined;
            answered.country = true;
            answered.arrival = true;
          }
          break;
        }
        case "arrival": p.arrival = v[0] as Profile["arrival"]; break;
        case "seeking": p.seeking = v; break;
        case "offering": p.offering = v; break;
        case "access": p.access = v; if (!v.some((x) => REAL_NEEDS.includes(x))) { p.accessPrefs = []; answered.accessHelp = true; } else answered.accessHelp = false; break;
        case "accessHelp": p.accessPrefs = v; break;
        case "next": p.next = v[0] as NextChoice; break;
        case "recap": break;
        default: return state;
      }
      const withUser = pushUser({ ...base, profile: p, answered }, { from: "user", kind: "choice", step: a.step, values: v });
      if (a.step === "next") return { ...withUser, messages: push(withUser, [A(`a.final.${v[0]}` as CopyKey, undefined, true)]), misses: 0 };
      return advance(state, withUser, a.step);
    }

    case "FORM_NAME": {
      const name = a.name.trim();
      if (!name) return state;
      const p = { ...state.profile, name: name.charAt(0).toLocaleUpperCase() + name.slice(1) };
      const s = pushUser({ ...state, past: snapshot(state), profile: p, answered: { ...state.answered, name: true } }, { from: "user", kind: "text", text: name });
      return advance(state, s, "name");
    }

    case "FORM_COUNTRY": {
      const raw = a.country.trim();
      if (!raw) return state;
      const id = extractCountry(raw) ?? `custom:${raw}`;
      const p = { ...state.profile, country: id, origin: id === "DZ" ? ("algerian" as const) : ("foreign" as const) };
      const answered = { ...state.answered, country: true, origin: true };
      if (id === "DZ") answered.arrival = true;
      const s = pushUser({ ...state, past: snapshot(state), profile: p, answered }, { from: "user", kind: "text", text: raw });
      return advance(state, s, "country");
    }

    case "FORM_PLACE": {
      const city = a.city ? cleanCity(a.city) : undefined;
      if (!city) return state;
      const p = { ...state.profile, city, university: a.university?.trim() || state.profile.university, field: a.field || state.profile.field };
      const label = [cityName(city, lang), p.university, fieldName(p.field, lang)].filter(Boolean).join(" · ");
      const s = pushUser({ ...state, past: snapshot(state), profile: p, answered: { ...state.answered, place: true } }, { from: "user", kind: "text", text: label });
      return advance(state, s, "place");
    }

    case "TEXT": {
      const text = a.text.trim();
      if (!text) return state;
      const step = nextStep(state);
      const p = { ...state.profile };
      const answered = { ...state.answered };
      let understood = false;

      // Facts that can come up at ANY step (the "Ibrahim, Sénégal, informatique à Oran" sentence).
      const name = extractName(text, step === "name");
      if (name && !p.name) { p.name = name; answered.name = true; understood = true; }
      const country = extractCountry(text);
      if (country && !p.country && step !== "seeking" && step !== "offering") {
        p.country = country; p.origin = country === "DZ" ? "algerian" : "foreign";
        answered.origin = true; answered.country = true; if (country === "DZ") answered.arrival = true; understood = true;
      }
      const city = extractCity(text);
      if (city && !p.city) { p.city = city; answered.place = true; understood = true; }
      const field = extractField(text);
      if (field && !p.field && (step === "name" || step === "place" || step === "role")) { p.field = field; understood = true; }
      const role = extractRole(text);
      if (role && !p.role && (step === "name" || step === "role")) { p.role = role; answered.role = true; understood = true; }

      // Step-specific parsing.
      switch (step) {
        case "origin": {
          const o = extractOrigin(text);
          if (o && !p.origin) { p.origin = o; answered.origin = true; if (o !== "foreign") { answered.country = true; answered.arrival = true; if (o === "algerian") p.country = "DZ"; } understood = true; }
          break;
        }
        case "arrival": {
          const ar = extractArrival(text);
          if (ar) { p.arrival = ar; answered.arrival = true; understood = true; }
          break;
        }
        case "seeking": case "offering": {
          const ids = extractOptions(text, step === "seeking" ? SEEKING : OFFERING);
          if (ids.length) { p[step] = ids; answered[step] = true; understood = true; }
          break;
        }
        case "access": {
          const ids = extractOptions(text, [...ACCESS, ...ACCESS_NONE]);
          if (ids.length) { p.access = ids; answered.access = true; if (!ids.some((x) => REAL_NEEDS.includes(x))) answered.accessHelp = true; understood = true; }
          break;
        }
        case "accessHelp": {
          const ids = extractOptions(text, ACCESS_HELP);
          if (ids.length) { p.accessPrefs = ids; answered.accessHelp = true; understood = true; }
          break;
        }
        case "next": {
          const n = extractNext(text);
          if (n) return reducer(state, { type: "CHOICE", step: "next", values: [n] });
          break;
        }
        default: break;
      }
      // If the name question got other facts but no name, don't ask it twice.
      if (step === "name" && understood && !p.name) answered.name = true;

      const base = pushUser({ ...state, past: snapshot(state) }, { from: "user", kind: "text", text });
      if (!understood) return { ...base, messages: push(base, [A("a.miss")]), misses: state.misses + 1 };
      return advance(state, { ...base, profile: p, answered }, step);
    }

    case "SKIP": {
      const step = nextStep(state);
      if (step === "next" || step === "recap") return state;
      const answered = { ...state.answered, [step]: true };
      if (step === "origin") { answered.country = true; answered.arrival = true; }
      if (step === "access") answered.accessHelp = true;
      const s = { ...state, past: snapshot(state), answered };
      return advance(state, s, step);
    }

    case "BACK": {
      const prev = state.past[state.past.length - 1];
      if (!prev) return state;
      return { ...prev, profile: { ...prev.profile, language: lang }, past: state.past.slice(0, -1) };
    }

    case "EDIT": {
      const p = { ...state.profile };
      const answered = { ...state.answered, recap: false, next: false };
      answered[a.step] = false;
      switch (a.step) {
        case "name": p.name = undefined; break;
        case "role": p.role = undefined; break;
        case "origin": p.origin = undefined; p.country = undefined; p.arrival = undefined; answered.country = false; answered.arrival = false; break;
        case "country": p.country = undefined; break;
        case "arrival": p.arrival = undefined; break;
        case "place": p.city = undefined; p.university = undefined; p.field = undefined; break;
        case "seeking": p.seeking = []; break;
        case "offering": p.offering = []; break;
        case "access": p.access = []; p.accessPrefs = []; answered.accessHelp = false; break;
        default: break;
      }
      const s = { ...state, past: snapshot(state), profile: p, answered };
      return { ...s, messages: push(s, [A("a.edit"), ...questionFor(nextStep(s), p)]), misses: 0 };
    }

    case "CONSENT": {
      const s = { ...state, past: snapshot(state), profile: { ...state.profile, consent: a.consent }, answered: { ...state.answered, recap: true } };
      const withUser = pushUser(s, { from: "user", kind: "choice", step: "recap", values: ["ok"] });
      return { ...withUser, messages: push(withUser, questionFor("next", s.profile)), misses: 0 };
    }
  }
}

/* ────────────────────────── Profile summary (card + recap + dashboard) ────────────────────────── */

export interface Row {
  id: string;
  label: CopyKey;
  value?: string;
  editStep?: StepId;
  locked?: boolean;
}

export function summarize(p: Profile): Row[] {
  const lang = p.language;
  const rows: Row[] = [];
  const langName = { fr: "Français", ar: "العربية", en: "English" }[lang];
  rows.push({ id: "language", label: "pr.language", value: langName });
  rows.push({ id: "name", label: "pr.name", value: p.name, editStep: "name" });
  rows.push({ id: "role", label: "pr.role", value: p.role ? t(lang, `o.role.${p.role}` as CopyKey) : undefined, editStep: "role" });
  if (p.role !== "explorer") {
    const origin = p.origin === "undisclosed" ? t(lang, "pr.undisclosed")
      : p.origin === "algerian" ? t(lang, "o.origin.algerian")
      : p.origin === "foreign" ? [t(lang, "o.origin.foreign"), countryName(p.country, lang)].filter(Boolean).join(" · ")
      : undefined;
    rows.push({ id: "origin", label: "pr.origin", value: origin, editStep: "origin" });
    if (p.origin === "foreign" && p.arrival) rows.push({ id: "arrival", label: "pr.arrival", value: t(lang, `o.arrival.${p.arrival}` as CopyKey), editStep: "arrival" });
    const place = [cityName(p.city, lang), p.university].filter(Boolean).join(" · ");
    rows.push({ id: "place", label: "pr.place", value: place || undefined, editStep: "place" });
    if (p.field) rows.push({ id: "field", label: "pr.field", value: fieldName(p.field, lang), editStep: "place" });
    rows.push({ id: "seeking", label: "pr.seeking", value: p.seeking.length ? joinList(p.seeking, "seeking", lang) : undefined, editStep: "seeking" });
    rows.push({ id: "offering", label: "pr.offering", value: p.offering.length ? joinList(p.offering, "offering", lang) : undefined, editStep: "offering" });
    const acc = p.access.length
      ? p.access.includes("private") ? t(lang, "pr.undisclosed")
        : p.access.includes("none") ? t(lang, "pr.none")
        : p.access.map((x) => choiceLabel("access", x, lang)).join(", ")
      : undefined;
    rows.push({ id: "access", label: "pr.access", value: acc, editStep: "access", locked: true });
  }
  return rows;
}

export const filledCount = (p: Profile) => summarize(p).filter((r) => r.value && r.id !== "language").length;

/** Route the dashboard (page 02) will use. */
export function dashboardRoute(p: Profile): string {
  if (p.role === "rafiq") return "/accueil?as=rafiq";
  if (p.origin === "foreign") return "/accueil?as=foreign";
  return "/accueil?as=newcomer";
}

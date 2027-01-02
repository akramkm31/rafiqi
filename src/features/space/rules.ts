import { QUESTIONS, SPACE_PAGES, type Moment, type Question, type Step } from "./content";
import type { Profile, Space } from "@/lib/types";

/*
 * Which pages a student sees first, and why. Plain rules, no AI: each place can be explained to the student,
 * and nothing they answer leaves the device.
 */

export interface Reason { step: Step | "mine" | "fill"; opt?: string; /** 0 = what the student chose first. */ rank?: number }
export interface Place { id: string; score: number; why: Reason[]; /** Useful at this time of day. */ now?: boolean; pinned?: boolean }

export const question = (id: Step) => QUESTIONS.find((q) => q.id === id)!;
/** Someone who comes to help is not asked what worries them, but what they can give. */
export const questionsFor = (s: Space): Question[] => QUESTIONS.filter((q) => q.id !== (s.who === "helper" ? "worry" : "give"));
export const isAnswered = (s: Space, id: Step, city?: string) => (id === "city" ? !!city : id === "worry" || id === "give" ? !!s[id]?.length : !!s[id]);

export const momentAt = (hour: number): Moment => (hour >= 5 && hour < 11 ? "morning" : hour >= 11 && hour < 18 ? "noon" : "evening");

// Far apart on purpose: what the student chose first stays first, whatever else a page gets.
const CHOSEN = [400, 280, 160], EVENING = 520, MOST = 9, LEAST = 6;
const FILL = ["calendar", "manger", "map", "transport", "budget", "activities", "offres", "revisions", "journey", "messages", "sante"];
const FILL_HELPER = ["rafiq", "messages", "activities", "benevolat", "clubs", "map", "evenements", "calendar"];

/** The pages for these answers at this moment, strongest first. What the student changed by hand always wins. */
export function recommend(s: Space, moment: Moment, city?: string): Place[] {
  const got = new Map<string, Place>();
  const give = (id: string, points: number, why: Reason) => {
    const p = got.get(id) ?? { id, score: 0, why: [] };
    p.score = Math.max(p.score, points); // not added up: two small reasons never pass a first choice
    if (!p.why.some((w) => w.step === why.step && w.opt === why.opt)) p.why.push(why);
    got.set(id, p);
  };
  const pages = (step: Step, v: string) => question(step).options.find((o) => o.id === v)?.pages ?? [];

  if (s.who) pages("who", s.who).forEach((id, i) => give(id, i ? 8 : 20, { step: "who", opt: s.who }));
  if (city) give("map", 14, { step: "city" });
  const many = s.who === "helper" ? "give" : "worry";
  (s[many] ?? []).forEach((v, rank) => pages(many, v).forEach((id, i) => give(id, CHOSEN[rank] * (i ? 0.1 : 1), { step: many, opt: v, rank })));
  if (s.evening) pages("evening", s.evening).forEach((id, i) => give(id, (moment === "evening" ? EVENING : 26) * (i ? 0.1 : 1), { step: "evening", opt: s.evening }));
  for (const id of s.add ?? []) give(id, 30, { step: "mine" });
  for (const p of got.values()) if (SPACE_PAGES[p.id].at.includes(moment)) { p.score += 15; p.now = true; }

  const order = [...got.values()].filter((p) => !s.out?.includes(p.id)).sort((a, b) => b.score - a.score);
  // Not enough said to fill the space: pages useful to many, shown as what they are, suggestions.
  for (const id of s.who === "helper" ? FILL_HELPER : FILL) {
    if (order.length >= LEAST) break;
    if (!order.some((p) => p.id === id) && !s.out?.includes(id)) order.push({ id, score: 0, why: [{ step: "fill" }], now: SPACE_PAGES[id].at.includes(moment) });
  }
  const pinned = (s.pin ?? []).flatMap((id) => order.find((p) => p.id === id) ?? []);
  return [...pinned.map((p) => ({ ...p, pinned: true })), ...order.filter((p) => !pinned.includes(p))]
    .filter((p, i) => i < MOST || s.add?.includes(p.id)); // what was added by hand is never cut
}

/** What is kept on the device can come from another version: only known answers and pages are read. */
export function readSpace(raw: unknown): Space | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const one = (id: Step) => question(id).options.find((o) => o.id === r[id])?.id;
  const some = (id: Step) => (Array.isArray(r[id]) ? [...new Set(r[id] as unknown[])].filter((v): v is string => question(id).options.some((o) => o.id === v)).slice(0, 3) : undefined);
  const ids = (k: string) => (Array.isArray(r[k]) ? [...new Set(r[k] as unknown[])].filter((v): v is string => typeof v === "string" && Object.hasOwn(SPACE_PAGES, v)) : []);
  return { who: one("who"), worry: some("worry"), give: some("give"), evening: one("evening"), pace: one("pace"), pin: ids("pin"), out: ids("out"), add: ids("add"), all: typeof r.all === "boolean" ? r.all : undefined, film: typeof r.film === "string" && /^[a-z-]{2,30}$/.test(r.film) ? r.film : undefined };
}

const SEEK: Record<string, string> = { papers: "admin", housing: "housing", money: "grant", courses: "study", alone: "friends", moving: "transport" };
const SEEK_FOREIGN: Record<string, string> = { ...SEEK, papers: "residency", money: "bank", moving: "city" };
const OFFER: Record<string, string> = { welcome: "company", lang: "culture", town: "city", time: "company" };

/** The same answers in the words the rest of the app already uses: role, origin, needs (Mon Rafiqi, SOS, profile). */
export function toProfile(p: Profile, space: Space): Profile {
  const foreign = space.who === "abroad";
  const helper = space.who === "helper";
  const next: Profile = { ...p, space, role: helper ? "rafiq" : space.who ? "newcomer" : (p.role ?? "newcomer") };
  if (foreign) next.origin = "foreign";
  // Another answer than "from another country" says nothing about the origin: an older "foreign" is no longer true,
  // except for a helper, who was not asked.
  else if (space.who && !helper && p.origin === "foreign") { next.origin = undefined; next.country = undefined; next.arrival = undefined; next.studyLang = undefined; }
  next.seeking = helper ? [] : !space.worry ? p.seeking : space.worry.map((w) => (foreign ? SEEK_FOREIGN : SEEK)[w]);
  if (helper && space.give) next.offering = [...new Set(space.give.map((g) => OFFER[g]))];
  return next;
}

import type { Module } from "@/features/hub/grades";
import { readStored } from "@/features/hub/kit";
import type { HubEvent, HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import type { Range } from "./freetime";
import type { Spoken } from "./darja";
import type { BoostKind } from "./motivation";
import type { Card, Notion } from "./study";
import type { Course, Mastery } from "./tutor";
import { examId, partsOf } from "./exams";
import { byTime, isComing, toTime, type Level, type PlanModule, type Session, type Slot } from "./planning";

/**
 * What "Mes révisions" keeps, on this device only. The modules and their coefficients are those of the grade
 * simulator, the exams are events of the calendar: each is written in one place.
 */
export interface Revision {
  levels: Record<string, Level>;
  /** What the student said they do not know yet, by module id. A likely date may still be given. */
  unknown: Record<string, { date?: boolean; coef?: boolean }>;
  slots: Slot[];
  /** The student changed their week. Until then a plan is made from the usual one (freetime.ts weekOf). */
  ownWeek?: boolean;
  /** The free time of one date, when it is not that of its weekday. */
  days: Record<string, Range[]>;
  length: number;
  perDay: number;
  sessions: Session[];
  /** Sessions to come of a plan the student has not accepted yet. */
  proposal?: Session[];
  /** What the proposal was worked out from (steps.ts inputsKey): a proposal from other inputs is not shown. */
  proposalKey?: string;
  /** The same for the plan kept: the student is told when it no longer fits their exams or free time. */
  planKey?: string;
  /** What the tutor drew from each module's documents, by module id. */
  courses: Record<string, Course>;
  /** How far the student is with each notion of the tutor, by notion id. */
  mastery: Record<string, Mastery>;
  /** What the assistant speaks once the student wrote in another language than the page (`page`). A new page language starts afresh. */
  speaks?: { in: Spoken; page: Lang };
  /** The kind of encouraging words the student prefers, and their own. Never sent anywhere. */
  boost?: { kind?: BoostKind; mine?: string };
  notions: Notion[];
  cards: Card[];
  /** The last sheet of each module, written by the student. */
  sheets: Record<string, string>;
}
export const emptyRevision: Revision = { levels: {}, unknown: {}, slots: [], days: {}, length: 45, perDay: 180, sessions: [], notions: [], cards: [], sheets: {}, courses: {}, mastery: {} };
export const revisionOf = (hub: HubState): Revision => ({ ...emptyRevision, ...hub.revision });

/** The calendar's events with the module's first exam written, moved, or removed when it has no date. */
export function withExam(events: HubEvent[], module: { id: string; name: string }, date: string, time: string): HubEvent[] {
  const rest = events.filter((e) => e.id !== examId(module.id));
  return date ? [...rest, { id: examId(module.id), date, time: time || undefined, type: "exam", title: module.name }] : rest;
}

export function planModules(hub: HubState, modules: Module[]): PlanModule[] {
  const { levels, unknown } = revisionOf(hub);
  // A coefficient the student does not know counts as an average one, neither favoured nor forgotten.
  const known = modules.filter((m) => m.coef > 0);
  const average = known.length ? known.reduce((n, m) => n + m.coef, 0) / known.length : 1;
  return modules.map((m) => {
    const exams = partsOf(hub.events, m.id).map((p) => ({ date: p.date, time: p.time || undefined, end: p.end || undefined }));
    return {
      id: m.id, coef: m.coef > 0 ? m.coef : unknown[m.id]?.coef ? average : 0, level: levels[m.id] ?? 2, ...exams.at(-1),
      ...(exams.length > 1 && { exams }), ...(!exams.length && unknown[m.id]?.date && { waiting: true }),
    };
  });
}

/** Accepting a plan replaces the sessions to come and nothing else. */
export function accept(r: Revision, now: Date): Revision {
  if (!r.proposal) return r;
  return { ...r, sessions: [...r.sessions.filter((s) => !isComing(s, now)), ...r.proposal.filter((s) => isComing(s, now))], proposal: undefined, proposalKey: undefined };
}

/** The accepted sessions, for the calendar and the alerts. Those of a module deleted since are left out. */
export function sessionEvents(hub: HubState) {
  const sessions = hub.revision?.sessions ?? [];
  if (!sessions.length) return [];
  const names = new Map(readStored<Module[]>("grades", []).map((m) => [m.id, m.name]));
  return [...sessions].sort(byTime).flatMap((s) => {
    const title = names.get(s.moduleId);
    return title === undefined || s.status === "missed" ? []
      : [{ id: s.id, date: s.date, time: toTime(s.start), type: "revision" as const, title, planned: s.status === "planned" }];
  });
}

import type { Module } from "@/features/hub/grades";
import { readStored } from "@/features/hub/kit";
import type { HubEvent, HubState } from "@/lib/storage";
import type { Card, Notion } from "./study";
import type { Course, Mastery } from "./tutor";
import { byTime, isComing, toTime, type Level, type PlanModule, type Session, type Slot } from "./planning";

/**
 * What "Mes révisions" keeps, on this device only. The modules and their coefficients are those of the grade
 * simulator, the exams are events of the calendar: each is written in one place.
 */
export interface Revision {
  levels: Record<string, Level>;
  slots: Slot[];
  length: number;
  perDay: number;
  sessions: Session[];
  /** Sessions to come of a plan the student has not accepted yet. */
  proposal?: Session[];
  /** What the proposal was worked out from (steps.ts inputsKey): a proposal from other inputs is not shown. */
  proposalKey?: string;
  /** What the tutor drew from each module's documents, by module id. */
  courses: Record<string, Course>;
  /** How far the student is with each notion of the tutor, by notion id. */
  mastery: Record<string, Mastery>;
  notions: Notion[];
  cards: Card[];
  /** The last sheet of each module, written by the student. */
  sheets: Record<string, string>;
}
export const emptyRevision: Revision = { levels: {}, slots: [], length: 45, perDay: 120, sessions: [], notions: [], cards: [], sheets: {}, courses: {}, mastery: {} };
export const revisionOf = (hub: HubState): Revision => ({ ...emptyRevision, ...hub.revision });

export const examId = (moduleId: string) => `rev-${moduleId}`;
export const examOf = (hub: HubState, moduleId: string) => hub.events.find((e) => e.id === examId(moduleId));

/** The calendar's events with this exam written, moved, or removed when it has no date. */
export function withExam(events: HubEvent[], module: { id: string; name: string }, date: string, time: string): HubEvent[] {
  const rest = events.filter((e) => e.id !== examId(module.id));
  return date ? [...rest, { id: examId(module.id), date, time: time || undefined, type: "exam", title: module.name }] : rest;
}

export function planModules(hub: HubState, modules: Module[]): PlanModule[] {
  const { levels } = revisionOf(hub);
  return modules.map((m) => {
    const exam = examOf(hub, m.id);
    return { id: m.id, coef: m.coef, level: levels[m.id] ?? 2, date: exam?.date, time: exam?.time };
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

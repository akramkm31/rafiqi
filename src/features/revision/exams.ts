import type { ExamKind, HubEvent } from "@/lib/storage";
import { sameName } from "./names";
import { toMinutes, type Level } from "./planning";

/** One exam of a module. A module may have several: the written one, a practical, an oral. */
export interface ExamPart { date: string; time: string; end: string; place: string; kind: ExamKind }
/** A module as the student types it. Only the name is required: the rest can be completed later. */
export interface ModuleDraft {
  name: string;
  parts: ExamPart[];
  /** Not announced yet, or only likely. Without a date the module waits outside the plan, and blocks nothing. */
  unsureDate: boolean;
  /** 0 while it is not given. */
  coef: number;
  unknownCoef: boolean;
  level?: Level;
}
export const emptyPart: ExamPart = { date: "", time: "", end: "", place: "", kind: "written" };
export const emptyDraft: ModuleDraft = { name: "", parts: [emptyPart], unsureDate: false, coef: 0, unknownCoef: false };

/** Assumed length when the end is not given, only to notice two exams at the same time. */
const USUAL = 90;

export const examId = (moduleId: string) => `rev-${moduleId}`;
/** The events of one module's exams: "rev-<id>", then "rev-<id>~2" and so on. */
export const isExamOf = (e: HubEvent, moduleId: string) => e.id === examId(moduleId) || e.id.startsWith(`${examId(moduleId)}~`);

export const partsOf = (events: HubEvent[], moduleId: string): ExamPart[] =>
  events.filter((e) => isExamOf(e, moduleId))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""))
    .map((e) => ({ date: e.date, time: e.time ?? "", end: e.end ?? "", place: e.place ?? "", kind: e.kind ?? "written" }));

/** The calendar with these exams in place of the module's earlier ones. A part without a date is not an event. */
export function withExams(events: HubEvent[], module: { id: string; name: string }, parts: ExamPart[]): HubEvent[] {
  return [
    ...events.filter((e) => !isExamOf(e, module.id)),
    ...parts.filter((p) => p.date).map((p, i): HubEvent => ({
      id: i ? `${examId(module.id)}~${i + 1}` : examId(module.id), date: p.date, type: "exam", title: module.name,
      ...(p.time && { time: p.time }), ...(p.time && p.end && { end: p.end }), ...(p.place.trim() && { place: p.place.trim() }), ...(p.kind !== "written" && { kind: p.kind }),
    })),
  ];
}

export type DraftError = "name" | "double" | "end";

/** What stops the module from being saved. */
export function draftError(d: ModuleDraft, otherNames: string[]): DraftError | undefined {
  if (!d.name.trim()) return "name";
  if (otherNames.some((n) => sameName(n) === sameName(d.name))) return "double";
  if (d.parts.some((p) => p.time && p.end && p.end <= p.time)) return "end";
}

/** Another module's exam at the same time: possible, but more often a typing mistake, so it is only pointed out. */
export function clash(part: ExamPart, others: { name: string; parts: ExamPart[] }[]): string | undefined {
  if (!part.date || !part.time) return undefined;
  const range = (p: ExamPart) => { const from = toMinutes(p.time); return [from, p.end > p.time ? toMinutes(p.end) : from + USUAL]; };
  const [from, to] = range(part);
  return others.find((o) => o.parts.some((p) => {
    if (p.date !== part.date || !p.time) return false;
    const [a, b] = range(p);
    return from < b && to > a;
  }))?.name;
}

import type { PlanModule, Rules } from "./planning";

/**
 * What a plan still lacks. One is shown as soon as an exam has a date: a coefficient or a difficulty not given counts as
 * an average one, and the student is told that giving it makes the plan fairer.
 */
export type Missing = "date" | "coef" | "level";
export interface ModuleCheck { id: string; missing: Missing[] }
export interface Setup {
  /** Modules that still lack something. A module whose exam is over is complete. */
  modules: ModuleCheck[];
  /** How many modules lack each thing. */
  lacks: Record<Missing, number>;
  hasDate: boolean;
  hasFree: boolean;
  /** An exam with a date and some free time: a plan can be shown. */
  canPlan: boolean;
}

/** `levels` holds only the difficulties the student chose: the default one is not a choice. */
export function setup(list: PlanModule[], levels: Record<string, unknown>, hasFree: boolean): Setup {
  const modules = list.map((m) => ({
    id: m.id,
    missing: [
      ...(!m.date && !m.waiting ? ["date" as const] : []),
      ...(!(m.coef > 0) ? ["coef" as const] : []),
      ...(levels[m.id] === undefined ? ["level" as const] : []),
    ],
  })).filter((m) => m.missing.length);
  const count = (k: Missing) => modules.filter((m) => m.missing.includes(k)).length;
  // With no date at all there is nothing to plan towards.
  const hasDate = list.some((m) => m.date);
  return { modules, lacks: { date: count("date"), coef: count("coef"), level: count("level") }, hasDate, hasFree, canPlan: hasDate && hasFree };
}

/** The modules as the plan weighs them: without a coefficient, the average of the others. */
export function weighed(list: PlanModule[]): PlanModule[] {
  const known = list.filter((m) => m.coef > 0);
  const average = known.length ? known.reduce((n, m) => n + m.coef, 0) / known.length : 1;
  return list.map((m) => (m.coef > 0 ? m : { ...m, coef: average }));
}

/**
 * What a plan was worked out from. A proposal made from other inputs is out of date: it is not shown, so the student
 * never accepts a plan that forgets a module or a free time added since.
 */
export function inputsKey(list: PlanModule[], { slots, days = {}, length, perDay }: Rules) {
  const m = [...list].sort((a, b) => a.id.localeCompare(b.id)).map((x) => [x.id, x.coef, x.level, x.date ?? "", x.time ?? "", x.end ?? "", x.exams ?? []]);
  const s = [...slots].sort((a, b) => a.day - b.day || a.from - b.from).map((x) => [x.day, x.from, x.to]);
  const d = Object.entries(days).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([m, s, d, length, perDay]);
}

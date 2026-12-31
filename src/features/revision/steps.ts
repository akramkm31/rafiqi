import type { PlanModule, Slot } from "./planning";

/**
 * The order the student goes through, and what each step still lacks. A plan is never suggested before the student
 * has given every module with its exam, coefficient and difficulty, and their free time: a plan built on half the
 * modules would push the others aside without saying so.
 */
export type Step = 1 | 2 | 3 | 4;
export type Missing = "date" | "coef" | "level";

export interface ModuleCheck { id: string; missing: Missing[] }

export interface Setup {
  /** The first step not finished: 1 modules and exams, 2 free time, 3 plan, 4 documents and the tutor. */
  step: Step;
  /** Modules that still lack something. A module whose exam is over is complete. */
  modules: ModuleCheck[];
  hasModules: boolean;
  hasSlots: boolean;
  /** Every module complete and some free time: a plan may be asked for. */
  canPlan: boolean;
}

/** `levels` holds only the difficulties the student chose: the default one is not a choice. */
export function setup(list: PlanModule[], levels: Record<string, unknown>, slots: Slot[], hasPlan: boolean): Setup {
  const modules = list.map((m) => ({
    id: m.id,
    missing: [
      ...(!m.date ? ["date" as const] : []),
      ...(!(m.coef >= 1) ? ["coef" as const] : []),
      ...(levels[m.id] === undefined ? ["level" as const] : []),
    ],
  })).filter((m) => m.missing.length);
  const hasModules = list.length > 0;
  const hasSlots = slots.length > 0;
  const step1 = hasModules && modules.length === 0;
  const canPlan = step1 && hasSlots;
  const step: Step = !step1 ? 1 : !hasSlots ? 2 : !hasPlan ? 3 : 4;
  return { step, modules, hasModules, hasSlots, canPlan };
}

/**
 * What a plan was worked out from. A proposal made from other inputs is out of date: it is not shown, so the student
 * never accepts a plan that forgets a module or a free time added since.
 */
export function inputsKey(list: PlanModule[], slots: Slot[], length: number, perDay: number) {
  const m = [...list].sort((a, b) => a.id.localeCompare(b.id)).map((x) => [x.id, x.coef, x.level, x.date ?? "", x.time ?? ""]);
  const s = [...slots].sort((a, b) => a.day - b.day || a.from - b.from).map((x) => [x.day, x.from, x.to]);
  return JSON.stringify([m, s, length, perDay]);
}

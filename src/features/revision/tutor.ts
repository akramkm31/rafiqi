/**
 * The tutor's rules, with no AI: which notion comes next, when a notion counts as mastered, how a new explanation
 * differs from the last one, and the progress shown to the student. The AI writes the explanations and the questions;
 * it never decides that a notion is learnt.
 */
export type Priority = 1 | 2 | 3;
export type DocKind = "course" | "td" | "td_solution" | "other";

export interface Chapter { id: string; title: string }
export interface TNotion {
  id: string;
  chapterId: string;
  name: string;
  /** 1 essential, 2 important, 3 secondary. */
  priority: Priority;
  /** Hard to grasp: explained in smaller steps from the start. */
  complex: boolean;
  /** What the student's own documents say about it: definitions, formulas, method. The tutor teaches from this. */
  keyPoints: string;
  /** An exercise of the TDs that practises it, if any. */
  exercise?: string;
}
/** What the documents of one module became: the tutor's knowledge base and its teaching order. */
export interface Course {
  moduleId: string;
  chapters: Chapter[];
  /** In the order the tutor teaches them: what a notion rests on comes before it. */
  notions: TNotion[];
  /** The kinds of exercise the TDs ask, for questions in the style of the exam. */
  exerciseTypes: string[];
  /** Why this order, in one or two sentences, for the student. */
  strategy: string;
  analysedAt: string;
}

export type MasteryState = "new" | "learning" | "mastered";
export interface Mastery {
  notionId: string;
  state: MasteryState;
  /** Explanations given so far. Each new one uses the next approach. */
  explained: number;
  /** Evaluations that were not all right. */
  failedRounds: number;
  asked: number;
  correct: number;
  /** What the last wrong answers showed the student had not understood. */
  gaps: string[];
}

/** Ways of explaining, tried in turn: when one did not work, the next one is different. */
export const APPROACHES = ["direct", "analogy", "steps", "worked", "visual"] as const;
export type Approach = (typeof APPROACHES)[number];

/** A notion is validated only by an evaluation entirely right, of at least this many questions. */
export const VALIDATION_SIZE = 3;
/** After this many evaluations not all right, the notion is shown as a weak point. */
export const WEAK_AFTER = 2;

export const freshMastery = (notionId: string): Mastery => ({ notionId, state: "new", explained: 0, failedRounds: 0, asked: 0, correct: 0, gaps: [] });
export const masteryOf = (all: Record<string, Mastery>, notionId: string) => all[notionId] ?? freshMastery(notionId);

/** The approach of the next explanation. A complex notion starts step by step. */
export function approachFor(n: TNotion, m: Mastery): Approach {
  const first = n.complex ? APPROACHES.indexOf("steps") : 0;
  return APPROACHES[(first + m.explained) % APPROACHES.length];
}

/**
 * The notion to work on now: one already started and not mastered first, so the student finishes what they began,
 * then the first new one in the teaching order. Undefined when everything is mastered.
 */
export function nextNotion(course: Course, all: Record<string, Mastery>): TNotion | undefined {
  const open = course.notions.filter((n) => masteryOf(all, n.id).state !== "mastered");
  return open.find((n) => masteryOf(all, n.id).state === "learning") ?? open[0];
}

export const explained = (m: Mastery): Mastery => ({ ...m, explained: m.explained + 1, state: m.state === "new" ? "learning" : m.state });

/**
 * The result of one evaluation. Mastered only when every answer is right and there were enough questions; otherwise
 * the notion stays in learning, and the gaps found are kept for the next explanation and the next questions.
 */
export function evaluated(m: Mastery, results: { correct: boolean; gap?: string }[]): Mastery {
  const right = results.filter((r) => r.correct).length;
  const all = results.length >= VALIDATION_SIZE && right === results.length;
  // The same misunderstanding seen in two answers is one gap.
  const gaps = [...new Set(results.flatMap((r) => (!r.correct && r.gap?.trim() ? [r.gap.trim().slice(0, 200)] : [])))];
  return {
    ...m,
    state: all ? "mastered" : "learning",
    asked: m.asked + results.length,
    correct: m.correct + right,
    failedRounds: all ? m.failedRounds : m.failedRounds + 1,
    gaps: all ? [] : gaps.slice(0, 5),
  };
}

/** The student starts a notion again, for instance before the exam: its history stays, its mastery does not. */
export const reopened = (m: Mastery): Mastery => ({ ...m, state: "learning", gaps: [] });

const WEIGHT: Record<Priority, number> = { 1: 3, 2: 2, 3: 1 };

export interface Progress {
  /** Share of the module validated, weighted: an essential notion counts three times a secondary one. 0 to 100. */
  percent: number;
  mastered: TNotion[];
  learning: TNotion[];
  todo: TNotion[];
  /** Not mastered after several evaluations, or with gaps left: the points to work on. */
  weak: { notion: TNotion; gaps: string[] }[];
  /** Right answers out of all answers given, 0 to 100; undefined before the first evaluation. */
  successRate?: number;
  asked: number;
  chapters: { chapter: Chapter; mastered: number; total: number }[];
}

/** Progress counts notions validated, never time spent or pages read. */
export function progressOf(course: Course, all: Record<string, Mastery>): Progress {
  const by = (s: MasteryState) => course.notions.filter((n) => masteryOf(all, n.id).state === s);
  const total = course.notions.reduce((t, n) => t + WEIGHT[n.priority], 0);
  const done = by("mastered").reduce((t, n) => t + WEIGHT[n.priority], 0);
  let asked = 0, correct = 0;
  for (const n of course.notions) { const m = masteryOf(all, n.id); asked += m.asked; correct += m.correct; }
  return {
    percent: total ? Math.round((100 * done) / total) : 0,
    mastered: by("mastered"),
    learning: by("learning"),
    todo: by("new"),
    weak: course.notions.flatMap((n) => {
      const m = masteryOf(all, n.id);
      return m.state !== "mastered" && (m.failedRounds >= WEAK_AFTER || m.gaps.length) ? [{ notion: n, gaps: m.gaps }] : [];
    }),
    successRate: asked ? Math.round((100 * correct) / asked) : undefined,
    asked,
    chapters: course.chapters.map((chapter) => {
      const list = course.notions.filter((n) => n.chapterId === chapter.id);
      return { chapter, mastered: list.filter((n) => masteryOf(all, n.id).state === "mastered").length, total: list.length };
    }).filter((c) => c.total > 0),
  };
}

/* ───────── Questions ───────── */

export interface McqQuestion { kind: "mcq"; id: string; q: string; choices: string[]; answer: number; explain: string }
export interface OpenQuestion { kind: "open"; id: string; q: string; expected: string; explain: string }
export type Question = McqQuestion | OpenQuestion;

/** A multiple-choice answer is checked here, without AI. */
export const mcqRight = (q: McqQuestion, choice: number | undefined) => choice === q.answer;

/** Questions as the AI wrote them, kept only if they can be used: a choice question with its answer among its choices. */
export function usableQuestions(raw: unknown[], newId: () => string): Question[] {
  const out: Question[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    const q = typeof x.q === "string" ? x.q.trim().slice(0, 600) : "";
    const explain = typeof x.explain === "string" ? x.explain.trim().slice(0, 800) : "";
    if (!q) continue;
    if (x.kind === "mcq" && Array.isArray(x.choices)) {
      const choices = x.choices.filter((c): c is string => typeof c === "string" && !!c.trim()).map((c) => c.trim().slice(0, 200)).slice(0, 5);
      const answer = Number(x.answer);
      if (choices.length >= 2 && Number.isInteger(answer) && answer >= 0 && answer < choices.length && new Set(choices).size === choices.length) {
        out.push({ kind: "mcq", id: newId(), q, choices, answer, explain });
      }
    } else if (x.kind === "open" && typeof x.expected === "string" && x.expected.trim()) {
      out.push({ kind: "open", id: newId(), q, expected: x.expected.trim().slice(0, 800), explain });
    }
  }
  return out.slice(0, 5);
}

/* ───────── From the analysis to the course ───────── */

/** What the analysis of the documents returns (server/revision/tutor.ts), as far as the course needs it. */
export interface AnalysisIn {
  strategy: string;
  exerciseTypes: string[];
  chapters: { title: string; notions: { name: string; priority: number; complex: boolean; keyPoints: string; exercise?: string }[] }[];
}

const MAX_NOTIONS = 20;

/** The course kept on the device: ids given, lengths capped, empty names dropped, the teaching order kept. */
export function courseFrom(a: AnalysisIn, moduleId: string, newId: () => string, now: Date): Course {
  const chapters: Chapter[] = [];
  const notions: TNotion[] = [];
  for (const ch of a.chapters) {
    const title = ch.title.trim().slice(0, 100);
    const list = ch.notions.filter((n) => n.name.trim());
    if (!title || !list.length) continue;
    const chapter = { id: newId(), title };
    chapters.push(chapter);
    for (const n of list) {
      if (notions.length >= MAX_NOTIONS) break;
      notions.push({
        id: newId(), chapterId: chapter.id, name: n.name.trim().slice(0, 100),
        priority: (n.priority <= 1 ? 1 : n.priority >= 3 ? 3 : 2) as Priority,
        complex: !!n.complex, keyPoints: n.keyPoints.trim().slice(0, 1_200),
        ...(n.exercise?.trim() && { exercise: n.exercise.trim().slice(0, 500) }),
      });
    }
  }
  return {
    moduleId, chapters: chapters.filter((c) => notions.some((n) => n.chapterId === c.id)), notions,
    exerciseTypes: a.exerciseTypes.map((t) => t.trim().slice(0, 100)).filter(Boolean).slice(0, 8),
    strategy: a.strategy.trim().slice(0, 600), analysedAt: now.toISOString(),
  };
}

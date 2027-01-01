import { sameName } from "./names";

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
export interface Source { id: string; kind: DocKind; name: string }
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
  /** The files the course was drawn from. Undefined for a course made before they were listed. */
  sources?: Source[];
}

/** A question answered wrong: what the next explanation takes up, and what the next test asks about in another way. */
export interface Missed { /** The question's id. */ id: string; q: string; right: string; given: string; gap: string }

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
  /** The questions still to be made up for. The next test asks only about these: what was answered right is not asked again. */
  redo?: Missed[];
  /** Evaluations not all right since the last success: past a few, the student may set the notion aside for later. */
  streak?: number;
  /** Set aside by the student: taught again after the other notions, never dropped. */
  later?: boolean;
  /** Recall checks passed since the notion was mastered: each one pushes the next further away. */
  reviews?: number;
  /** When a mastered notion should be checked again ("YYYY-MM-DD"): memory fades without it. */
  due?: string;
}

/** Ways of explaining, tried in turn: when one did not work, the next one is different. */
export const APPROACHES = ["direct", "analogy", "steps", "worked", "visual"] as const;
export type Approach = (typeof APPROACHES)[number];

/** A notion is validated only by an evaluation entirely right, of at least this many questions. */
export const VALIDATION_SIZE = 3;
/** After this many evaluations not all right, the notion is shown as a weak point. */
export const WEAK_AFTER = 2;
/** After this many evaluations in a row not all right, the tutor offers a break from this notion. */
export const PAUSE_AFTER = 3;
/** Days before each recall check of a mastered notion: 1, then 3, 7 and 14. */
export const REVIEW_DAYS = [1, 3, 7, 14];

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (today: Date, n: number) => isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
/**
 * When to check a mastered notion again. Never after its exam: a check that would fall later is brought back to the day
 * before, the last useful moment. Undefined when no day is left between today and the exam.
 */
export function dueDate(reviews: number, today: Date, exam?: string): string | undefined {
  const due = inDays(today, REVIEW_DAYS[Math.min(reviews, REVIEW_DAYS.length - 1)]);
  if (!exam || due < exam) return due;
  const [y, m, d] = exam.split("-").map(Number);
  const eve = isoDay(new Date(y, m - 1, d - 1));
  return eve > isoDay(today) ? eve : undefined;
}

export const freshMastery = (notionId: string): Mastery => ({ notionId, state: "new", explained: 0, failedRounds: 0, asked: 0, correct: 0, gaps: [] });
export const masteryOf = (all: Record<string, Mastery>, notionId: string) => all[notionId] ?? freshMastery(notionId);

/** The approach of the next explanation. A complex notion starts step by step. */
export function approachFor(n: TNotion, m: Mastery): Approach {
  const first = n.complex ? APPROACHES.indexOf("steps") : 0;
  return APPROACHES[(first + m.explained) % APPROACHES.length];
}

/**
 * The notion to work on now: one already started and not mastered first, so the student finishes what they began,
 * then the first new one in the teaching order, then those set aside. Undefined when everything is mastered.
 */
export function nextNotion(course: Course, all: Record<string, Mastery>): TNotion | undefined {
  const open = course.notions.filter((n) => masteryOf(all, n.id).state !== "mastered");
  const later = (n: TNotion) => !!masteryOf(all, n.id).later;
  return open.find((n) => masteryOf(all, n.id).state === "learning" && !later(n)) ?? open.find((n) => !later(n)) ?? open[0];
}

/** Mastered notions whose recall check is due, the oldest first: checked before anything new. */
export function dueReviews(course: Course, all: Record<string, Mastery>, today: Date): TNotion[] {
  const day = isoDay(today);
  return course.notions
    .filter((n) => { const m = masteryOf(all, n.id); return m.state === "mastered" && !!m.due && m.due <= day; })
    .sort((a, b) => masteryOf(all, a.id).due!.localeCompare(masteryOf(all, b.id).due!));
}

/** The student sets a notion aside after several tries: it comes back after the others, with its gaps kept. */
export const postponed = (m: Mastery): Mastery => ({ ...m, later: true, streak: 0 });

export const explained = (m: Mastery): Mastery => ({ ...m, explained: m.explained + 1, state: m.state === "new" ? "learning" : m.state });

/** What was asked and answered in an evaluation, in the order of its results. */
export interface Paper { questions: Question[]; answers: Record<string, string | number> }

/**
 * The result of one evaluation. Mastered when every answer is right and there were enough questions. Otherwise the
 * notion stays in learning, and each mistake is kept: the next test asks about those alone, and the notion is mastered
 * once every one of them was made up for with a right answer to another question.
 */
export function evaluated(m: Mastery, results: { correct: boolean; gap?: string }[], today = new Date(), exam?: string, paper?: Paper): Mastery {
  const right = results.filter((r) => r.correct).length;
  const retest = !!paper?.questions.some((q) => q.of);
  const wrong = (paper?.questions ?? []).flatMap((q, i): Missed[] => {
    if (!results[i] || results[i].correct) return [];
    const given = paper!.answers[q.id];
    return [{ id: q.id, q: q.q, right: q.kind === "mcq" ? q.choices[q.answer] : q.expected, given: (q.kind === "mcq" ? q.choices[given as number] ?? "" : String(given ?? "").trim()).slice(0, 400), gap: (results[i].gap?.trim() || q.q).slice(0, 200) }];
  });
  // A mistake that got no question this time is still to be made up for.
  const redo = retest ? [...(m.redo ?? []).filter((x) => !paper!.questions.some((q) => q.of === x.id)), ...wrong] : wrong;
  const all = right === results.length && (retest ? !redo.length : results.length >= VALIDATION_SIZE);
  // The same misunderstanding seen in two answers is one gap.
  const gaps = [...new Set((paper ? redo : results.filter((r) => !r.correct)).flatMap((r) => (r.gap?.trim() ? [r.gap.trim().slice(0, 200)] : [])))];
  // A recall check passed pushes the next one further; a failed one sends the notion back to learning.
  const reviews = m.state === "mastered" ? (m.reviews ?? 0) + 1 : 0;
  return {
    ...m,
    state: all ? "mastered" : "learning",
    asked: m.asked + results.length,
    correct: m.correct + right,
    failedRounds: all ? m.failedRounds : m.failedRounds + 1,
    gaps: all ? [] : gaps.slice(0, 5),
    redo: all ? undefined : redo.slice(0, QUIZ_SIZE),
    streak: all ? 0 : (m.streak ?? 0) + 1,
    later: all ? false : m.later,
    reviews: all ? reviews : 0,
    due: all ? dueDate(reviews, today, exam) : undefined,
  };
}

/** The student starts a notion again, for instance before the exam: its history stays, its mastery does not. */
export const reopened = (m: Mastery): Mastery => ({ ...m, state: "learning", gaps: [], redo: undefined, reviews: 0, due: undefined });

const WEIGHT: Record<Priority, number> = { 1: 3, 2: 2, 3: 1 };

export interface Progress {
  /** Share of the module validated, weighted: an essential notion counts three times a secondary one. 0 to 100. */
  percent: number;
  mastered: TNotion[];
  learning: TNotion[];
  todo: TNotion[];
  /** Not mastered after several evaluations, or with gaps left: the points to work on. */
  weak: { notion: TNotion; gaps: string[] }[];
  /** Mastered notions whose recall check is due today or before. */
  due: TNotion[];
  /** Right answers out of all answers given, 0 to 100; undefined before the first evaluation. */
  successRate?: number;
  asked: number;
  chapters: { chapter: Chapter; mastered: number; total: number }[];
}

/** Progress counts notions validated, never time spent or pages read. */
export function progressOf(course: Course, all: Record<string, Mastery>, today = new Date()): Progress {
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
    due: dueReviews(course, all, today),
    successRate: asked ? Math.round((100 * correct) / asked) : undefined,
    asked,
    chapters: course.chapters.map((chapter) => {
      const list = course.notions.filter((n) => n.chapterId === chapter.id);
      return { chapter, mastered: list.filter((n) => masteryOf(all, n.id).state === "mastered").length, total: list.length };
    }).filter((c) => c.total > 0),
  };
}

/* ───────── Questions ───────── */

/** `of`: in a new test, the mistake (Missed.id) this question makes up for. */
export interface McqQuestion { kind: "mcq"; id: string; of?: string; q: string; choices: string[]; answer: number; explain: string }
export interface OpenQuestion { kind: "open"; id: string; of?: string; q: string; expected: string; explain: string }
export type Question = McqQuestion | OpenQuestion;

/** A multiple-choice answer is checked here, without AI. */
export const mcqRight = (q: McqQuestion, choice: number | undefined) => choice === q.answer;

/** Questions asked for: some may be dropped, when their answer is not found again (server/revision/tutor.ts). */
export const QUIZ_SIZE = 5;

/** Enough questions, and one the student cannot pass by picking at random. */
export const fullEvaluation = (qs: Question[]) => qs.length >= VALIDATION_SIZE && qs.some((q) => q.kind === "open");

function shuffled<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; }
  return out;
}

/**
 * Questions as the AI wrote them, kept only if they can be used: a choice question with its answer among its choices.
 * The choices are mixed again, because a model tends to put the right one in the same place.
 * With `missed`, one question for each mistake, found by its "point"; the others are dropped.
 */
export function usableQuestions(raw: unknown[], newId: () => string, random = Math.random, missed?: Missed[]): Question[] {
  const out: Question[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    const q = typeof x.q === "string" ? x.q.trim().slice(0, 600) : "";
    const explain = typeof x.explain === "string" ? x.explain.trim().slice(0, 800) : "";
    if (!q) continue;
    const of = missed?.[Number(x.point ?? NaN)]?.id, mark = of ? { of } : {};
    if (missed && (!of || out.some((o) => o.of === of))) continue;
    if (x.kind === "mcq" && Array.isArray(x.choices)) {
      const choices = x.choices.filter((c): c is string => typeof c === "string" && !!c.trim()).map((c) => c.trim().slice(0, 200)).slice(0, 5);
      const answer = Number(x.answer);
      if (choices.length >= 2 && Number.isInteger(answer) && answer >= 0 && answer < choices.length && new Set(choices).size === choices.length) {
        const mixed = shuffled(choices, random);
        out.push({ kind: "mcq", id: newId(), q, choices: mixed, answer: mixed.indexOf(choices[answer]), explain, ...mark });
      }
    } else if (x.kind === "open" && typeof x.expected === "string" && x.expected.trim()) {
      out.push({ kind: "open", id: newId(), q, expected: x.expected.trim().slice(0, 800), explain, ...mark });
    }
  }
  return out.slice(0, 5);
}

/* ───────── From the analysis to the course ───────── */

/** What the analysis of the documents returns (server/revision/tutor.ts), as far as the course needs it. */
export interface AnalysisIn {
  /** The module's title as the documents give it. */ module?: string;
  strategy: string;
  exerciseTypes: string[];
  chapters: { title: string; notions: { name: string; priority: number; complex: boolean; keyPoints: string; exercise?: string }[] }[];
}

/** For one reading. */
const MAX_NOTIONS = 30;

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

const MAX_POINTS = 1_400;
/** What two files say of one notion. A TD must not replace what the course explained. */
const joined = (old: string, more: string) => (!more || old.includes(more) ? old : more.includes(old) ? more : `${old}\n${more}`).slice(0, MAX_POINTS);

/**
 * A new analysis over an earlier one. A notion found again keeps its id, and so its mastery: adding a TD never makes the
 * student start over. `keepOld`: only the new files were read, so what they say is added to what was known.
 */
export function mergeCourse(made: Course, old: Course | undefined, keepOld: boolean): Course {
  if (!old) return made;
  const before = new Map(old.notions.map((n) => [sameName(n.name), n]));
  if (!keepOld) return { ...made, notions: made.notions.map((n) => ({ ...n, id: before.get(sameName(n.name))?.id ?? n.id })) };
  const found = new Map(made.notions.map((n) => [sameName(n.name), n]));
  const notions = old.notions.map((n): TNotion => {
    const more = found.get(sameName(n.name));
    return more ? { ...n, priority: Math.min(n.priority, more.priority) as Priority, complex: n.complex || more.complex, keyPoints: joined(n.keyPoints, more.keyPoints), exercise: n.exercise ?? more.exercise } : n;
  });
  const chapters = [...old.chapters];
  for (const n of made.notions) {
    if (before.has(sameName(n.name))) continue;
    const title = made.chapters.find((c) => c.id === n.chapterId)?.title ?? "";
    let home = chapters.find((c) => sameName(c.title) === sameName(title));
    if (!home) { home = { id: n.chapterId, title }; chapters.push(home); }
    notions.push({ ...n, chapterId: home.id });
  }
  return { ...old, chapters, notions, exerciseTypes: [...new Set([...old.exerciseTypes, ...made.exerciseTypes])].slice(0, 8), strategy: old.strategy || made.strategy, analysedAt: made.analysedAt };
}

/** What kind of file a name suggests. The student can change it. */
export function kindOf(name: string): DocKind {
  const s = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/corrig|correction|solution|حل|تصحيح/.test(s)) return "td_solution";
  if (/(?:^|[^a-z])(?:td|tp)s?(?=$|[^a-z])|serie|exerc|\bexo|examen|sujet|سلسلة|تمارين|تمرين|امتحان|اعمال/.test(s)) return "td";
  return "course";
}

/** Files read together: what one request can hold. A file bigger than that alone is left out by the caller. */
export function batches<T extends { size: number }>(files: T[], max: number): T[][] {
  const out: T[][] = [];
  let room = 0;
  for (const f of files) {
    if (!out.length || f.size > room) { out.push([]); room = max; }
    out.at(-1)!.push(f);
    room -= f.size;
  }
  return out;
}

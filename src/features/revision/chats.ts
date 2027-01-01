import { readKept, writeKept } from "@/lib/keep";
import { mcqRight, type Mastery, type Question } from "./tutor";

/**
 * The conversations with the assistant, on this device only: kept or gone with the tab like the rest (lib/keep.ts), and
 * erased by "Quitter". A message about the student's own distress is never written here.
 */
export interface Result { correct: boolean; gap: string; feedback: string }
export type Answers = Record<string, string | number>;
export interface QuizItem {
  kind: "quiz"; id: string; notionId: string; /** A check of a notion mastered days ago. */ recall: boolean;
  questions: Question[]; answers: Answers; /** The question on the screen. */ at: number;
  /** Each answer is corrected as soon as it is given, by question id. It can no longer be changed. */ marks?: Record<string, Result>;
  /** Absent until every question is corrected. */ results?: Result[];
  /** The mastery before this evaluation: a contested answer is counted again from it. */ before?: Mastery;
  contested?: number[];
  /** Mistakes still to be made up for after this evaluation. */ left?: number;
}
export interface TextItem { kind: "text"; id: string; role: "student" | "tutor"; text: string; /** The sheet written at the end of a module: how many notions it holds. */ summary?: number }
export type Item = TextItem | QuizItem;
export interface Chat { id: string; moduleId: string; /** The notion being worked on. */ notionId?: string; title: string; at: string; items: Item[] }

const KEY = "rafiqi.chats.v1";
const MAX_CHATS = 60, MAX_ITEMS = 300, MAX_CHARS = 2_500_000;

export function loadChats(): Chat[] {
  try {
    const all = JSON.parse(readKept(KEY) ?? "[]") as Chat[];
    return Array.isArray(all) ? all.filter((c) => c && typeof c.id === "string" && Array.isArray(c.items)) : [];
  } catch { return []; }
}

/** The latest first, and no more than the device can hold: the oldest go. */
export function trimmed(chats: Chat[]): Chat[] {
  const out = [...chats].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_CHATS).map((c) => (c.items.length > MAX_ITEMS ? { ...c, items: c.items.slice(-MAX_ITEMS) } : c));
  let size = 0;
  return out.filter((c, i) => (size += JSON.stringify(c).length) <= MAX_CHARS || i === 0);
}
export const saveChats = (chats: Chat[]) => writeKept(KEY, JSON.stringify(chats));

/** The evaluation waiting for answers, if any. */
export const openQuiz = (c: Chat | undefined) => c?.items.findLast((i): i is QuizItem => i.kind === "quiz" && !i.results);
export const lastQuiz = (c: Chat | undefined) => c?.items.findLast((i): i is QuizItem => i.kind === "quiz");

/** A choice is corrected here, at once. Undefined for an open answer: the assistant reads it. */
export function markOf(q: Question, answer: string | number | undefined): Result | undefined {
  return q.kind === "mcq" ? { correct: mcqRight(q, answer as number | undefined), gap: "", feedback: "" } : undefined;
}
/**
 * What the assistant still has to read, by index: open answers given and not marked, and wrong choices whose confusion is
 * not known yet. The latter wait for the next call, so that a choice costs no waiting.
 */
export const toRead = (quiz: QuizItem) => quiz.questions.flatMap((q, i) => {
  const m = quiz.marks?.[q.id];
  return (q.kind === "open" ? !m && !!String(quiz.answers[q.id] ?? "").trim() : m && !m.correct && !m.gap) ? [i] : [];
});
/** Every question corrected, in order; undefined while one is not. */
export function resultsOf(quiz: QuizItem): Result[] | undefined {
  const all = quiz.questions.flatMap((q) => quiz.marks?.[q.id] ?? []);
  return all.length === quiz.questions.length ? all : undefined;
}

const MAX_TURNS = 12, MAX_TURN = 6_000;
/** What the assistant is told of the conversation. */
export const turnsOf = (c: Chat | undefined) =>
  (c?.items ?? []).filter((i): i is TextItem => i.kind === "text" && !i.summary).slice(-MAX_TURNS).map(({ role, text }) => ({ role, text: text.slice(0, MAX_TURN) }));

export const titleFrom = (text: string) => { const t = text.replace(/\s+/g, " ").trim(); return t.length > 60 ? `${t.slice(0, 57)}…` : t; };

import { expect, it } from "vitest";
import { markOf, openQuiz, resultsOf, titleFrom, toRead, trimmed, turnsOf, type Chat, type QuizItem } from "./chats";

const text = (role: "student" | "tutor", text: string) => ({ kind: "text" as const, id: text, role, text });
const quiz = (p: Partial<QuizItem> = {}): QuizItem => ({ kind: "quiz", id: "q", notionId: "n", recall: false, questions: [], answers: {}, at: 0, ...p });
const chat = (p: Partial<Chat> = {}): Chat => ({ id: "c", moduleId: "m", title: "", at: "2027-01-01T10:00:00Z", items: [], ...p });

it("finds the evaluation still to answer, not one already marked", () => {
  expect(openQuiz(chat({ items: [quiz(), text("student", "un indice ?")] }))?.id).toBe("q");
  expect(openQuiz(chat({ items: [quiz({ results: [] })] }))).toBeUndefined();
});

it("tells the assistant the last messages only, without the evaluations", () => {
  const items = [quiz(), ...Array.from({ length: 20 }, (_, i) => text("student", `m${i}`))];
  const turns = turnsOf(chat({ items }));
  expect(turns).toHaveLength(12);
  expect(turns.at(-1)).toEqual({ role: "student", text: "m19" });
});

it("keeps the latest conversations when there are too many or they are too big", () => {
  const many = Array.from({ length: 70 }, (_, i) => chat({ id: `c${i}`, at: `2027-01-01T10:00:${String(i % 60).padStart(2, "0")}.${i}Z` }));
  expect(trimmed(many)).toHaveLength(60);
  const big = [chat({ id: "old", at: "2027-01-01" }), chat({ id: "new", at: "2027-01-02", items: [text("tutor", "x".repeat(2_499_000))] })];
  expect(trimmed(big).map((c) => c.id)).toEqual(["new"]);
  expect(titleFrom("a ".repeat(80)).length).toBeLessThanOrEqual(58);
});

it("corrects a choice at once, and leaves to the assistant only what must be read", () => {
  const mcq = (id: string) => ({ kind: "mcq" as const, id, q: "?", choices: ["a", "b"], answer: 1, explain: "" });
  const questions = [mcq("x"), mcq("y"), { kind: "open" as const, id: "z", q: "?", expected: "e", explain: "" }];
  expect(markOf(questions[0], 1)?.correct).toBe(true);
  expect(markOf(questions[0], 0)?.correct).toBe(false);
  expect(markOf(questions[2], "e")).toBeUndefined();
  const marks = { x: markOf(questions[0], 0)!, y: markOf(questions[1], 1)! };
  const open = quiz({ questions, marks, answers: { x: 0, y: 1 } });
  // The wrong choice, for its confusion; not the right one, nor an answer not written yet.
  expect(toRead(open)).toEqual([0]);
  expect(toRead({ ...open, answers: { ...open.answers, z: "mot" } })).toEqual([0, 2]);
  expect(resultsOf(open)).toBeUndefined();
  const read = { correct: false, gap: "confond", feedback: "" }, done = { ...open, marks: { ...marks, x: read, z: read } };
  expect(toRead(done)).toEqual([]);
  expect(resultsOf(done)?.map((r) => r.correct)).toEqual([false, true, false]);
});

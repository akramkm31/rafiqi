import { beforeEach, expect, it, vi } from "vitest";
const ask = vi.hoisted(() => vi.fn<(key: string, model: string, request: object, timeoutMs: number) => Promise<string>>());
vi.mock("./chat", () => ({ ask }));
const { chat, grade, quiz, summary, teach } = await import("./tutor");

const notion = { module: "Analyse 1", name: "Limite", keyPoints: "lim f(x) = L" };
const verdict = (correct: boolean, gap = "") => ({ correct, gap, feedback: "" });
const items = [{ q: "1", expected: "A", answer: "B", correct: false }, { q: "2", expected: "L", answer: "L" }];
const answers = (results: object[]) => ask.mockResolvedValueOnce(JSON.stringify({ results }));
const asked = () => (ask.mock.lastCall![2] as { input: string }).input;
beforeEach(() => ask.mockReset().mockResolvedValue("ok"));

it("keeps the verdict of a choice question whatever the model says", async () => {
  answers([verdict(true), verdict(true)]);
  expect((await grade("k", "m", { notion, items, teach: "fr" })).map((r) => r.correct)).toEqual([false, true]);
});

it("fails when an answer was not marked, instead of counting it wrong", async () => {
  answers([verdict(false, "confond")]);
  await expect(grade("k", "m", { notion, items, teach: "fr" })).rejects.toThrow("1 answers out of 2");
});

it("speaks of earlier explanations only when they are in the conversation", async () => {
  const p = { notion, approach: "analogy" as const, first: false, teach: "fr" as const };
  await teach("k", "m", { ...p, gaps: ["confond limite et valeur"], history: [] });
  expect(asked()).toContain("confond limite et valeur");
  expect(asked()).not.toContain("explanations above");
  await teach("k", "m", { ...p, gaps: [], history: [] });
  expect(asked()).toContain("on another day");
  await teach("k", "m", { ...p, gaps: [], history: [{ role: "tutor", text: "Une limite…" }] });
  expect(asked()).toContain("explanations above");
});

it("answers during an evaluation or without a course, whatever action the model chose", async () => {
  const p = { notion, approach: "direct" as const, gaps: [], history: [], notions: ["Limite"], mastered: false, teach: "fr" as const, question: "?" };
  const says = (action: string, message = "Voici.") => ask.mockResolvedValueOnce(JSON.stringify({ action, message }));
  says("evaluate");
  expect(await chat("k", "m", p)).toEqual({ action: "evaluate", message: "Voici.", notion: "" });
  says("evaluate");
  expect((await chat("k", "m", { ...p, pending: "Combien vaut la limite ?" })).action).toBe("answer");
  expect(asked()).toContain("Never give the answer");
  says("next");
  expect((await chat("k", "m", { ...p, notion: undefined })).action).toBe("answer");
  says("reexplain", " ");
  await expect(chat("k", "m", p)).rejects.toThrow("empty");
});

it("drops the questions whose answer is not found again", async () => {
  const mcq = (q: string, answer: number) => ({ kind: "mcq", q, choices: ["A", "B", "C"], answer, explain: "" });
  const open = { kind: "open", q: "Pourquoi ?", expected: "Parce que", explain: "" };
  const p = { notion, exerciseTypes: [], gaps: ["confond limite et valeur"], previous: [], count: 5, teach: "fr" as const };
  ask.mockResolvedValueOnce(JSON.stringify({ questions: [mcq("1", 0), mcq("2", 1), mcq("3", 2), mcq("4", 0), open] }));
  answers([{ right: [0], sound: true }, { right: [2], sound: true }, { right: [1, 2], sound: true }, { right: [0], sound: false }, { right: [], sound: true }]);
  expect((await quiz("k", "m", p)).map((x) => (x as { q: string }).q)).toEqual(["1", "Pourquoi ?"]);
  expect((ask.mock.calls[0][2] as { input: string }).input).toContain("on EACH of these points");
  // The checker is not told the answers.
  expect(asked()).not.toContain('"answer"');
  ask.mockResolvedValueOnce(JSON.stringify({ questions: [open] }));
  answers([]);
  await expect(quiz("k", "m", p)).rejects.toThrow("0 questions out of 1");
});

it("explains and asks again about the mistakes only", async () => {
  const missed = [{ q: "Combien vaut f(2) ?", right: "4", given: "2", gap: "oublie le carré" }];
  await teach("k", "m", { notion, approach: "analogy", gaps: ["oublie le carré"], missed, first: false, history: [], teach: "fr" });
  expect(asked()).toContain("ONLY these points");
  expect(asked()).toContain("new concrete example");
  ask.mockResolvedValueOnce(JSON.stringify({ questions: [{ kind: "open", q: "f(3) ?", expected: "9", explain: "", point: 0 }] }));
  answers([{ right: [], sound: true }]);
  expect(await quiz("k", "m", { notion, exerciseTypes: [], gaps: [], missed, previous: [], count: 1, teach: "fr" })).toMatchObject([{ point: 0 }]);
  const first = (ask.mock.calls.at(-2)![2] as { input: string }).input;
  expect(first).toContain("exactly 1 new question:");
  expect(first).not.toContain("0 \"mcq\"");
});

it("always leaves something to explain again after a wrong answer", async () => {
  answers([verdict(false), verdict(true)]);
  expect((await grade("k", "m", { notion, items, teach: "fr" })).map((r) => r.gap)).toEqual(["1", ""]);
});

it("writes the summary from the key points, with the trap of what was hard", async () => {
  await summary("k", "m", { module: "Analyse 1", notions: [{ name: "Limite", keyPoints: "lim f(x) = L" }], hard: ["Limite"], teach: "fr" });
  expect(asked()).toContain("lim f(x) = L");
  expect(asked()).toContain('hard for this student: ["Limite"]');
});

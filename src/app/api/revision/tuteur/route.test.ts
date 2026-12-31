import { afterEach, beforeEach, expect, it, vi } from "vitest";
const analyse = vi.hoisted(() => vi.fn(async () => ({ module: "Analyse 1", strategy: "", exerciseTypes: [], chapters: [] })));
const teach = vi.hoisted(() => vi.fn(async () => "Une limite, c'est la valeur dont f(x) s'approche."));
const chat = vi.hoisted(() => vi.fn(async () => ({ action: "evaluate", message: "Très bien, vérifions.", notion: "" })));
const quiz = vi.hoisted(() => vi.fn(async () => [{ kind: "mcq", q: "?", choices: ["a", "b"], answer: 0, explain: "" }]));
const grade = vi.hoisted(() => vi.fn(async () => [{ correct: false, gap: "confond", feedback: "" }]));
const summary = vi.hoisted(() => vi.fn(async () => "Limite\n• lim f(x) = L"));
vi.mock("@/server/revision/tutor", () => ({ analyse, teach, chat, summary, quiz, grade, MAX_DOCS_BYTES: 8_000_000 }));
const timetable = vi.hoisted(() => vi.fn(async () => [{ name: "Analyse 1", day: 12, month: 1, year: 2027, time: "08:30", group: null, coef: null }]));
vi.mock("@/server/revision/timetable", () => ({ timetable }));
vi.mock("@/server/revision/gemini", () => ({ DEFAULT_MODEL: "m" }));
const { GET, POST } = await import("./route");

const notion = { module: "Analyse 1", name: "Limite", keyPoints: "lim f(x) = L" };
const talk = { mode: "chat", notion, approach: "direct", gaps: [], history: [], notions: ["Limite"], mastered: false };
const send = async (body: object, host = "localhost:3100", site = "same-origin") => {
  const res = await POST(new Request("http://localhost:3100/api/revision/tuteur", { method: "POST", headers: { host, "sec-fetch-site": site }, body: JSON.stringify({ teach: "fr", ...body }) }));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("REVISION_ESSAI", "1"); vi.stubEnv("GEMINI_API_KEY", "KEY"); });
afterEach(() => vi.unstubAllEnvs());

it("analyses the documents, teaches, asks questions and grades on a developer's computer", async () => {
  expect((await send({ mode: "analyse", docs: [{ kind: "td_solution", type: "application/pdf", data: "JVBERi0xLjQ=" }, { kind: "course", type: "image/jpeg", data: "/9j/4AAQ" }] })).body).toMatchObject({ analysis: { module: "Analyse 1" } });
  expect((await send({ mode: "teach", notion, approach: "analogy", gaps: [], first: true, history: [] })).body.answer).toContain("limite");
  expect((await send({ mode: "quiz", notion, gaps: ["confond"], count: 3, exerciseTypes: [], previous: [] })).body.questions).toHaveLength(1);
  expect((await send({ mode: "grade", notion, items: [{ q: "?", expected: "L", answer: "je sais pas" }] })).body.results).toHaveLength(1);
});

it("refuses a file that is not what it says, unknown approaches and too many questions", async () => {
  expect((await send({ mode: "analyse", docs: [{ kind: "course", type: "application/pdf", data: "aGVsbG8=" }] })).status).toBe(400);
  expect((await send({ mode: "teach", notion, approach: "shout", gaps: [], first: true, history: [] })).status).toBe(400);
  expect((await send({ mode: "quiz", notion, gaps: [], count: 9, exerciseTypes: [], previous: [] })).status).toBe(400);
  expect(analyse).not.toHaveBeenCalled();
});

it("stops on a serious message before the AI sees it", async () => {
  const { body } = await send({ ...talk, question: "je veux mourir" });
  expect(body.stop).toBeDefined();
  expect((await send({ mode: "chat", approach: "direct", gaps: [], history: [], notions: [], mastered: false, question: "je veux mourir" })).body.stop).toBeDefined();
  expect(chat).not.toHaveBeenCalled();
});

it("is closed to another device, another site and any built app", async () => {
  expect((await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [] }, "192.168.1.5:3100")).status).toBe(404);
  expect((await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [] }, "localhost:3100", "cross-site")).status).toBe(403);
  vi.stubEnv("NODE_ENV", "production");
  expect((await GET(new Request("http://localhost:3100/api/revision/tuteur", { headers: { host: "localhost:3100" } }))).status).toBe(404);
});

it("takes back its own longest answer in the conversation", async () => {
  teach.mockResolvedValueOnce("x".repeat(7_000));
  const first = await send({ mode: "teach", notion, approach: "direct", gaps: [], first: true, history: [] });
  const again = await send({ mode: "teach", notion, approach: "analogy", gaps: [], first: false, history: [{ role: "tutor", text: first.body.answer }] });
  expect(again.status).toBe(200);
});

it("says when Google is busy", async () => {
  quiz.mockRejectedValueOnce(new Error("Gemini 429: busy"));
  expect((await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [] })).body).toEqual({ error: "busy" });
});

it("tries the screens with the fake tutor, without a key and without calling the AI", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("AI_PROVIDER", "fake");
  const { body } = await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [] });
  expect(body.questions).toHaveLength(3);
  expect(quiz).not.toHaveBeenCalled();
});

it("passes a recall check and a contested answer on to the tutor", async () => {
  await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [], recall: true });
  expect(quiz.mock.lastCall).toEqual(expect.arrayContaining([expect.objectContaining({ recall: true })]));
  await send({ mode: "grade", notion, contest: true, items: [{ q: "?", expected: "L", answer: "L, la limite" }] });
  expect(grade.mock.lastCall).toEqual(expect.arrayContaining([expect.objectContaining({ contest: true })]));
});

it("reads an exam timetable from a PDF or a photo, and refuses a file that is not what it says", async () => {
  const read = (type: string, data: string) => send({ mode: "timetable", file: { type, data }, hint: "L1 groupe 2" });
  expect((await read("application/pdf", "JVBERi0xLjQ=")).body.exams).toHaveLength(1);
  expect((await read("image/jpeg", "/9j/4AAQ")).status).toBe(200);
  expect((await read("image/png", "iVBORw0KGgoAAAA=")).status).toBe(200);
  expect(timetable.mock.lastCall).toContain("L1 groupe 2");
  timetable.mockClear();
  expect((await read("image/png", "JVBERi0xLjQ=")).status).toBe(400);
  expect((await read("image/svg+xml", "PHN2Zz4=")).status).toBe(400);
  expect(timetable).not.toHaveBeenCalled();
});

it("passes the notions already known to a new analysis", async () => {
  await send({ mode: "analyse", docs: [{ kind: "td", type: "application/pdf", data: "JVBERi0xLjQ=" }], known: ["Limite"] });
  expect(analyse.mock.lastCall).toContainEqual(["Limite"]);
});

it("answers a message with what to do next, with or without a course", async () => {
  expect((await send({ ...talk, question: "ok j'ai compris" })).body).toEqual({ action: "evaluate", answer: "Très bien, vérifions.", notion: "" });
  chat.mockResolvedValueOnce({ action: "answer", message: "[[PERSON]]", notion: "" });
  expect((await send({ ...talk, question: "je sais pas" })).body.stop).toBeDefined();
  expect((await send({ mode: "chat", approach: "direct", gaps: [], history: [], notions: [], mastered: false, question: "c'est quoi une limite ?" })).status).toBe(200);
});

it("writes a module's summary, for a few notions at a time", async () => {
  const notions = [{ name: "Limite", keyPoints: "lim f(x) = L" }];
  expect((await send({ mode: "summary", module: "Analyse 1", notions, hard: [] })).body).toEqual({ answer: "Limite\n• lim f(x) = L" });
  expect((await send({ mode: "summary", module: "Analyse 1", notions: Array(13).fill(notions[0]), hard: [] })).status).toBe(400);
});

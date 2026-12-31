import { afterEach, beforeEach, expect, it, vi } from "vitest";
const analyse = vi.hoisted(() => vi.fn(async () => ({ module: "Analyse 1", strategy: "", exerciseTypes: [], chapters: [] })));
const teach = vi.hoisted(() => vi.fn(async () => "Une limite, c'est la valeur dont f(x) s'approche."));
const quiz = vi.hoisted(() => vi.fn(async () => [{ kind: "mcq", q: "?", choices: ["a", "b"], answer: 0, explain: "" }]));
const grade = vi.hoisted(() => vi.fn(async () => [{ correct: false, gap: "confond", feedback: "" }]));
vi.mock("@/server/revision/tutor", () => ({ analyse, teach, quiz, grade, MAX_DOCS_BYTES: 8_000_000 }));
vi.mock("@/server/revision/gemini", () => ({ DEFAULT_MODEL: "m" }));
const { GET, POST } = await import("./route");

const notion = { module: "Analyse 1", name: "Limite", keyPoints: "lim f(x) = L" };
const send = async (body: object, host = "localhost:3100", site = "same-origin") => {
  const res = await POST(new Request("http://localhost:3100/api/revision/tuteur", { method: "POST", headers: { host, "sec-fetch-site": site }, body: JSON.stringify({ teach: "fr", ...body }) }));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("REVISION_ESSAI", "1"); vi.stubEnv("GEMINI_API_KEY", "KEY"); });
afterEach(() => vi.unstubAllEnvs());

it("analyses the documents, teaches, asks questions and grades on a developer's computer", async () => {
  expect((await send({ mode: "analyse", docs: [{ kind: "td_solution", data: "JVBERi0xLjQ=" }] })).body).toMatchObject({ analysis: { module: "Analyse 1" } });
  expect((await send({ mode: "teach", notion, approach: "analogy", gaps: [], first: true, history: [] })).body.answer).toContain("limite");
  expect((await send({ mode: "quiz", notion, gaps: ["confond"], count: 3, exerciseTypes: [], previous: [] })).body.questions).toHaveLength(1);
  expect((await send({ mode: "grade", notion, items: [{ q: "?", expected: "L", answer: "je sais pas" }] })).body.results).toHaveLength(1);
});

it("refuses other documents than PDF, unknown approaches and too many questions", async () => {
  expect((await send({ mode: "analyse", docs: [{ kind: "course", data: "aGVsbG8=" }] })).status).toBe(400);
  expect((await send({ mode: "teach", notion, approach: "shout", gaps: [], first: true, history: [] })).status).toBe(400);
  expect((await send({ mode: "quiz", notion, gaps: [], count: 9, exerciseTypes: [], previous: [] })).status).toBe(400);
  expect(analyse).not.toHaveBeenCalled();
});

it("stops on a serious message before the AI sees it", async () => {
  const { body } = await send({ mode: "teach", notion, approach: "direct", gaps: [], first: false, history: [], question: "je veux mourir" });
  expect(body.stop).toBeDefined();
  expect(teach).not.toHaveBeenCalled();
});

it("is closed to another device, another site and any built app", async () => {
  expect((await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [] }, "192.168.1.5:3100")).status).toBe(404);
  expect((await send({ mode: "quiz", notion, gaps: [], count: 3, exerciseTypes: [], previous: [] }, "localhost:3100", "cross-site")).status).toBe(403);
  vi.stubEnv("NODE_ENV", "production");
  expect((await GET(new Request("http://localhost:3100/api/revision/tuteur", { headers: { host: "localhost:3100" } }))).status).toBe(404);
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

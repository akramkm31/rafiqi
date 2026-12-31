import { afterEach, beforeEach, expect, it, vi } from "vitest";
const teach = vi.hoisted(() => vi.fn(async () => "Une limite, c'est la valeur dont f(x) s'approche."));
const chat = vi.hoisted(() => vi.fn());
vi.mock("@/server/revision/tutor", () => ({ analyse: vi.fn(async () => ({ chapters: [] })), teach, chat, summary: vi.fn(), quiz: vi.fn(), grade: vi.fn(), MAX_DOCS_BYTES: 8_000_000 }));
vi.mock("@/server/revision/timetable", () => ({ timetable: vi.fn() }));
/** The counters of the database, in memory. */
const counters = vi.hoisted(() => new Map<string, number>());
vi.mock("@/server/assistant/store", () => ({
  transaction: (work: (tx: object) => Promise<unknown>) => work({}), sweepCounters: async () => {},
  take: async (_: object, key: string, n: number, max: number) => { const v = (counters.get(key) ?? 0) + n; if (v > max) return false; counters.set(key, v); return true; },
}));
const withBudget = vi.hoisted(() => vi.fn(async (_call: object, run: (r: () => void) => Promise<unknown>) => run(() => {})));
vi.mock("@/server/assistant/budget", async (real) => ({ ...(await real<object>()), withBudget }));
const { Refused } = await import("@/server/assistant/budget");
const tutor = await import("./route");
const door = await import("../acces/route");
const { codeOf } = await import("@/server/revision/access");

const KEY = "k".repeat(40), URL = "https://rafiqi.example/api/revision/tuteur";
const headers = { host: "rafiqi.example", "sec-fetch-site": "same-origin", "x-forwarded-for": "41.100.0.1" };
const enter = (body: object, more = {}) => door.POST(new Request(URL, { method: "POST", headers: { ...headers, ...more }, body: JSON.stringify(body) }));
const cookieOf = async (n = 7) => (await enter({ code: codeOf(n, KEY), adult: true, google: true })).headers.get("set-cookie")!.split(";")[0];
const lesson = { mode: "teach", teach: "fr", notion: { module: "Analyse", name: "Limite", keyPoints: "lim" }, approach: "direct", gaps: [], first: true, history: [] };
const send = async (cookie: string, body: object = lesson, more = {}) => {
  const text = JSON.stringify(body);
  const res = await tutor.POST(new Request(URL, { method: "POST", headers: { ...headers, "content-length": String(text.length), cookie, ...more }, body: text }));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
beforeEach(() => {
  counters.clear(); vi.clearAllMocks();
  for (const [k, v] of Object.entries({ NODE_ENV: "production", REVISION_EN_LIGNE: "1", REVISION_CODE_KEY: KEY, REVISION_CODES: "30", DATABASE_URL: "mysql://x", GEMINI_API_KEY: "K", AI_PROVIDER: "gemini", AI_TUTOR_CODE_DAILY: "2", AI_TUTOR_CODE_READINGS: "1" })) vi.stubEnv(k, v);
});
afterEach(() => vi.unstubAllEnvs());

it("gives a session only for a good code, to an adult who agreed", async () => {
  expect((await enter({ code: "007-AAAAA-AAAAA", adult: true, google: true })).status).toBe(403);
  expect((await enter({ code: codeOf(7, KEY), adult: false, google: true })).status).toBe(400);
  expect((await enter({ code: codeOf(7, KEY), adult: true })).status).toBe(400);
  expect((await enter({ code: codeOf(7, KEY), adult: true, google: true }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect((await enter({ code: codeOf(7, KEY), adult: true, google: true })).headers.get("set-cookie")).toContain("HttpOnly");
});

it("stops someone who tries codes at random, not a campus that enters good ones", async () => {
  const from = { "x-forwarded-for": "41.100.0.9" };
  for (let i = 0; i < 40; i++) expect((await enter({ code: codeOf(7, KEY), adult: true, google: true }, from)).status).toBe(200);
  const answers = [];
  for (let i = 0; i < 21; i++) answers.push((await enter({ code: "007-AAAAA-AAAAA", adult: true, google: true }, from)).status);
  expect(answers.at(-1)).toBe(429);
});

it("answers nobody without a session, nor from another site", async () => {
  expect((await send("")).status).toBe(401);
  expect((await send("rafiqi_revision=7.9999999999999.2026-12.00")).status).toBe(401);
  expect((await send(await cookieOf(), lesson, { "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect((await tutor.GET(new Request(URL, { headers }))).status).toBe(401);
  expect(teach).not.toHaveBeenCalled();
});

it("counts each code on its own, and readings apart", async () => {
  const seven = await cookieOf(7), read = { mode: "analyse", teach: "fr", docs: [{ kind: "course", type: "application/pdf", data: "JVBERi0xLjQ=" }] };
  expect((await send(seven)).status).toBe(200);
  expect((await send(seven)).status).toBe(200);
  expect(await send(seven)).toEqual({ status: 429, body: { error: "limit" } });
  expect((await send(seven, read)).status).toBe(200);
  expect((await send(seven, read)).body).toEqual({ error: "limit" });
  expect((await send(await cookieOf(8))).status).toBe(200);
  expect(teach).toHaveBeenCalledTimes(3);
});

it("goes through the budget, and says when it is used up", async () => {
  const cookie = await cookieOf();
  await send(cookie);
  expect(withBudget.mock.lastCall![0]).toMatchObject({ kind: "revision", attempts: 1 });
  withBudget.mockRejectedValueOnce(new Refused("feature_budget"));
  expect(await send(cookie)).toEqual({ status: 503, body: { error: "budget" } });
});

it("stops a serious message before any count or call, without sending to pages that are not there", async () => {
  const { body } = await send(await cookieOf(), { mode: "chat", teach: "fr", notion: lesson.notion, approach: "direct", gaps: [], history: [], notions: [], mastered: false, question: "je veux mourir" });
  expect((body.stop as { actions: object[] }).actions).toEqual([{ call: "14" }, { call: "17" }, { call: "1055" }]);
  expect(counters.size).toBe(0);
  expect(chat).not.toHaveBeenCalled();
});

it("shows the same words when only the model saw it", async () => {
  teach.mockResolvedValueOnce("[[PERSON]]");
  expect((await send(await cookieOf())).body.stop).toBeDefined();
});

it("does not say what failed", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  teach.mockRejectedValueOnce(new Error("Gemini 400: key K refused"));
  expect(await send(await cookieOf())).toEqual({ status: 502, body: { error: "unavailable" } });
});

it("is closed when the switch is off, even with a session", async () => {
  const cookie = await cookieOf();
  vi.stubEnv("REVISION_EN_LIGNE", "");
  expect((await send(cookie)).status).toBe(404);
  expect((await enter({ code: codeOf(7, KEY), adult: true, google: true })).status).toBe(404);
});

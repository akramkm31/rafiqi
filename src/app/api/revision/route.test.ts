import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { costOf, Refused, worstCost } from "@/server/assistant/budget";

const who = vi.hoisted(() => ({ student: undefined as object | undefined, consent: true, hourly: true, answers: true, refuse: false }));
const ask = vi.hoisted(() => vi.fn(async () => "Une matrice est un tableau de nombres."));

vi.mock("@/server/members/session", () => ({ getStudent: async () => who.student }));
vi.mock("@/server/members/consent", () => ({ hasConsent: async () => who.consent }));
vi.mock("@/server/assistant/rateLimit", () => ({ takeClientQuota: async () => who.hourly }));
vi.mock("@/server/revision/quota", () => ({ takeStudentAnswer: async () => who.answers }));
vi.mock("@/server/revision/ia", () => ({ provider: () => (process.env.AI_PROVIDER ? { call: {}, ask } : undefined) }));
vi.mock("@/server/assistant/budget", async (original) => {
  const real = await original<typeof import("@/server/assistant/budget")>();
  return { ...real, withBudget: async (_: unknown, run: (r: () => void) => Promise<unknown>) => { if (who.refuse) throw new real.Refused("feature_budget"); return run(() => {}); } };
});

const { POST } = await import("./route");
const adult = { id: "s1", birthDate: "2000-05-01", verifiedAt: "2026-12-01" };
const good = { notion: "matrices", action: "explain", lang: "fr", about: "practical" };
const send = async (body: object = good, headers: Record<string, string> = {}) => {
  const res = await POST(new Request("http://localhost/api/revision", { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-forwarded-for": "41.100.1.2", ...headers }, body: JSON.stringify(body) }));
  return { status: res.status, body: (await res.json()) as { error?: string; answer?: string; stop?: { kind: string; actions: object[] } } };
};

beforeEach(() => {
  Object.assign(who, { student: adult, consent: true, hourly: true, answers: true, refuse: false });
  ask.mockClear();
  vi.stubEnv("REVISION_AI", "1");
  vi.stubEnv("AI_PROVIDER", "fake");
  vi.stubEnv("DATABASE_URL", "mysql://unused");
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/revision", () => {
  it("answers a verified adult student who agreed", async () => {
    expect(await send()).toMatchObject({ status: 200, body: { answer: "Une matrice est un tableau de nombres." } });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it.each(["REVISION_AI", "AI_PROVIDER", "DATABASE_URL"])("is closed without %s", async (name) => {
    vi.stubEnv(name, "");
    expect((await send()).status).toBe(404);
    expect(ask).not.toHaveBeenCalled();
  });

  it.each([["danger", "je veux mourir"], ["distress", "je me sens seul"], ["report", "il m'insulte en classe"], ["health", "j'ai mal au ventre"]])(
    "never sends a %s message to the model, even signed out and over every limit, even if called practical", async (kind, notion) => {
      Object.assign(who, { student: undefined, hourly: false, answers: false });
      const r = await send({ ...good, notion });
      expect(r.body.stop?.kind).toBe(kind);
      expect(ask).not.toHaveBeenCalled();
    });

  it("asks what an unknown notion is about before sending it", async () => {
    const r = await send({ notion: "zblorg", action: "explain", lang: "fr" });
    expect(r.body.stop?.kind).toBe("unsure");
    expect(ask).not.toHaveBeenCalled();
  });

  it.each([
    ["signed out", { student: undefined }, 401, "unauthorized"],
    ["card not checked", { student: { ...adult, verifiedAt: undefined } }, 403, "unverified"],
    ["17 years old", { student: { ...adult, birthDate: `${new Date().getUTCFullYear() - 17}-01-01` } }, 403, "adults_only"],
    ["no readable birth date", { student: { ...adult, birthDate: "" } }, 403, "adults_only"],
    ["no consent", { consent: false }, 403, "consent"],
    ["hourly limit", { hourly: false }, 429, "rate_limited"],
    ["daily or monthly limit", { answers: false }, 429, "rate_limited"],
    ["budget used up", { refuse: true }, 503, "budget_exhausted"],
  ])("refuses: %s", async (_, state, status, error) => {
    Object.assign(who, state);
    expect(await send()).toMatchObject({ status, body: { error } });
    expect(ask).not.toHaveBeenCalled();
  });

  it("refuses another site, a wrong body and a long message", async () => {
    expect((await send(good, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await send({ ...good, extra: 1 })).status).toBe(400);
    expect((await send({ ...good, notion: "a".repeat(81) })).status).toBe(400);
    expect(ask).not.toHaveBeenCalled();
  });

  it("does not show an answer that claims help is coming, nor log the message when the model fails", async () => {
    ask.mockResolvedValueOnce("Les secours sont en route");
    expect((await send()).status).toBe(502);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    ask.mockRejectedValueOnce(new Error("matrices SECRET"));
    expect((await send()).status).toBe(503);
    expect(JSON.stringify(log.mock.calls)).not.toContain("SECRET");
    log.mockRestore();
  });
});

describe("the price of a cheap model", () => {
  it("counts Claude Haiku 5.5 at its own price, not the unknown one", () => {
    expect(costOf({ model: "claude-haiku-5-5", usage: { input_tokens: 3000, output_tokens: 800 } }).cost).toBe(700);
    expect(costOf({ model: "claude-haiku-5-5", usage: { input_tokens: 200_000, output_tokens: 0 } }).cost).toBe(100_000);
    expect(worstCost("claude-haiku-5-5", 3000, 1500, 2)).toBe(2100);
    expect(worstCost("claude-opus-5-5", 1000, 1000, 1)).toBe(30_000);
    expect(worstCost("something-new", 1000, 1000, 1)).toBe(60_000);
    expect(new Refused("feature_budget").reason).toBe("feature_budget");
  });
});

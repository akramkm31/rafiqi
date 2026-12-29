/* Runs against a real, disposable database: set TEST_DATABASE_URL (see README). Skipped otherwise.
   It empties the ai_counters and ai_calls tables. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db/client";
import { aiCalls, aiCounters } from "@/server/db/schema";
import { periods, Refused, withBudget, worstCost, type Usage } from "./budget";
import { takeClientQuota } from "./rateLimit";
import { read } from "./store";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const dir = mkdtempSync(path.join(tmpdir(), "budget-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const call = { kind: "chat" as const, model: "claude-opus-5-5", inputTokens: 1000, maxTokens: 1000, timeoutMs: 1000 };
const RESERVED = worstCost(call.model, call.inputTokens, call.maxTokens, 2); // 0.06 $
const usage: Usage = { model: call.model, usage: { input_tokens: 500, output_tokens: 100 } };
const answer = async (report: (u: Usage) => void) => { report(usage); return "ok"; };
const spent = async () => [await read(periods(new Date()).day.key), await read(periods(new Date()).month.key)];
const visitor = (ip = "1.2.3.4") => new Request("http://x.test/", { headers: { "x-forwarded-for": ip } });
/** A second app instance: same database, fresh modules and connection pool. */
async function instance() {
  vi.resetModules();
  delete (globalThis as { rafiqiDb?: unknown }).rafiqiDb;
  return { ...(await import("./rateLimit")), ...(await import("./budget")) };
}

describe.skipIf(!url)("AI quotas and budget against a real database", () => {
  beforeAll(async () => {
    await migrate(db(), { migrationsFolder: "src/server/db/migrations" });
  });
  beforeEach(async () => {
    await db().delete(aiCounters);
    await db().delete(aiCalls);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("TEAM_ALERT_TELEGRAM_TOKEN", "");
    vi.stubEnv("AI_DAILY_BUDGET_USD", "100");
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "1000");
    vi.stubEnv("AI_MAX_CONCURRENT", "100");
    vi.stubEnv("AI_MAX_RETRIES", "1");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  afterAll(async () => {
    await db().delete(aiCounters);
    await db().delete(aiCalls);
  });

  it("lets exactly the quota through when requests arrive together on two instances, and keeps it after a restart", async () => {
    const other = await instance();
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? other.takeClientQuota : takeClientQuota)("chat", visitor())));
    expect(results.filter(Boolean)).toHaveLength(5);
    const restarted = await instance();
    expect(await restarted.takeClientQuota("chat", visitor())).toBe(false);
    expect(await restarted.takeClientQuota("chat", visitor("5.6.7.8"))).toBe(true);
    expect(await restarted.takeClientQuota("chat", visitor(), new Date(Date.now() + 3_600_000))).toBe(true);
  });

  it("gives a signed-in student their own, larger quota", async () => {
    const members = await import("@/server/members/session");
    const spy = vi.spyOn(members, "getStudent").mockResolvedValue({ id: "student-1" } as never);
    const limiter = await import("./rateLimit");
    const results = await Promise.all(Array.from({ length: 35 }, (_, i) => limiter.takeClientQuota("chat", visitor(`10.0.0.${i}`))));
    expect(results.filter(Boolean)).toHaveLength(30);
    spy.mockResolvedValue(undefined);
    expect(await limiter.takeClientQuota("chat", visitor())).toBe(true);
  });

  it("never reserves past the daily budget, even with parallel calls", async () => {
    vi.stubEnv("AI_DAILY_BUDGET_USD", String((3 * RESERVED) / 1e6));
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    let started = 0;
    const calls = Array.from({ length: 20 }, () => withBudget(call, async (report) => { started++; await held; report(usage); }));
    const settled = Promise.allSettled(calls);
    await vi.waitFor(async () => expect((await db().select().from(aiCalls)).length).toBe(3));
    await new Promise((r) => setTimeout(r, 500));
    expect(started).toBe(3);
    expect((await spent())[0]).toBe(3 * RESERVED);
    release();
    const refused = (await settled).filter((r) => r.status === "rejected");
    expect(refused).toHaveLength(17);
    expect(refused.every((r) => (r.reason as Refused).reason === "budget")).toBe(true);
  });

  it("replaces the reservation with the real cost and records the tokens", async () => {
    await expect(withBudget(call, answer)).resolves.toBe("ok");
    expect(await spent()).toEqual([4000, 4000]);
    const [row] = await db().select().from(aiCalls);
    expect(row).toMatchObject({ status: "done", inputTokens: 500, outputTokens: 100, costMicroUsd: 4000, reservedMicroUsd: RESERVED });
  });

  it("charges nothing for an HTTP error, and keeps the reservation after a timeout", async () => {
    await expect(withBudget(call, async () => { throw new Anthropic.APIError(529, undefined, "overloaded", undefined); })).rejects.toThrow();
    expect((await spent())[0]).toBe(0);
    await expect(withBudget(call, async () => { throw new Anthropic.APIConnectionTimeoutError(); })).rejects.toThrow();
    expect((await spent())[0]).toBe(RESERVED);
    expect((await db().select().from(aiCalls).where(eq(aiCalls.status, "unknown")))).toHaveLength(1);
  });

  it("refuses at the monthly limit without calling Claude", async () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "0");
    const run = vi.fn(answer);
    await expect(withBudget(call, run)).rejects.toMatchObject({ reason: "budget" });
    expect(run).not.toHaveBeenCalled();
    expect((await spent())[0]).toBe(0); // the day is not charged for a call that was refused
  });

  it("limits how many calls run at once", async () => {
    vi.stubEnv("AI_MAX_CONCURRENT", "2");
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const calls = Array.from({ length: 6 }, () => withBudget(call, async (report) => { await held; report(usage); }));
    const settled = Promise.allSettled(calls);
    await new Promise((r) => setTimeout(r, 1000));
    release();
    expect((await settled).filter((r) => r.status === "fulfilled")).toHaveLength(2);
    await expect(withBudget(call, answer)).resolves.toBe("ok");
  });

  it("caps the requests of everyone together per day", async () => {
    vi.stubEnv("AI_DAILY_REQUESTS", "2");
    await withBudget(call, answer);
    await withBudget(call, answer);
    await expect(withBudget(call, answer)).rejects.toMatchObject({ reason: "daily_requests" });
  });

  it("warns once at 70, 90 and 100 %", async () => {
    // Reservations count: the first call passes 70 and 90 %, the second reaches 100 %.
    const warn = vi.mocked(console.warn);
    const budget = RESERVED + 4000;
    vi.stubEnv("AI_DAILY_BUDGET_USD", String(budget / 1e6));
    for (let i = 0; i < 3; i++) await withBudget(call, answer).catch(() => {});
    await withBudget(call, answer).catch(() => {});
    const daily = warn.mock.calls.map((c) => String(c[0])).filter((m) => m.includes("du jour"));
    expect(daily.map((m) => m.match(/(\d+) %/)![1])).toEqual(["70", "90", "100"]);
  });

  it("goes through the real route: cost recorded, then quota, then spent budget (no network)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
    const facts = { name: null, role: null, origin: null, country: null, arrival: null, city: "oran", university: null, field: null, seeking: [], offering: [], next: null };
    const api = vi.fn(async () => Response.json({
      id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify({ facts, reply: "" }) }], usage: { input_tokens: 500, output_tokens: 100 },
    }));
    vi.stubGlobal("fetch", api);
    vi.resetModules();
    delete (globalThis as { rafiqiDb?: unknown }).rafiqiDb;
    const { POST } = await import("@/app/api/assistant/route");
    const { consentCookie } = await import("@/server/members/consent");
    const cookie = (await consentCookie({ granted: ["assistant"], refused: [] })).split(";")[0];
    const send = (ip: string) => POST(new Request("http://x.test/api/assistant", {
      method: "POST", headers: { "x-forwarded-for": ip, cookie }, body: JSON.stringify({ text: "Oran", step: "place", lang: "fr" }),
    }));
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await send("4.4.4.4")).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    expect((await spent())[0]).toBe(5 * 4000);
    vi.stubEnv("AI_DAILY_BUDGET_USD", "0");
    const res = await send("4.4.4.5");
    expect([res.status, await res.json()]).toEqual([503, { error: "budget_exhausted" }]);
    expect(api).toHaveBeenCalledTimes(5);
    vi.unstubAllGlobals();
  });
});

describe.skipIf(!url)("the revision share of the budget", () => {
  const revision = { kind: "revision" as const, model: "claude-haiku-5-5", inputTokens: 3000, maxTokens: 1500, timeoutMs: 1000 };
  const report = async (r: (u: Usage) => void) => { r({ model: revision.model, usage: { input_tokens: 3000, output_tokens: 800 } }); return "ok"; };
  beforeAll(async () => { await migrate(db(), { migrationsFolder: "src/server/db/migrations" }); });
  beforeEach(async () => {
    await db().delete(aiCounters);
    await db().delete(aiCalls);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("TEAM_ALERT_TELEGRAM_TOKEN", "");
    vi.stubEnv("AI_MAX_RETRIES", "1");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("stops at its own cap, leaves the other features alone, and keeps what was really spent", async () => {
    vi.stubEnv("AI_REVISION_DAILY_BUDGET_USD", "0.003");
    await expect(withBudget(revision, report)).resolves.toBe("ok");
    expect(await read(periods(new Date()).feature("revision").day)).toBe(700);
    await expect(withBudget(revision, report)).resolves.toBe("ok");
    await expect(withBudget(revision, report)).rejects.toMatchObject({ reason: "feature_budget" });
    expect((await spent())[0]).toBe(1400);
    await expect(withBudget(call, answer)).resolves.toBe("ok");
  });

  it("counts a student's answers by day and by month, both or neither", async () => {
    const { takeStudentAnswer } = await import("@/server/revision/quota");
    vi.stubEnv("AI_REVISION_STUDENT_DAILY", "2");
    vi.stubEnv("AI_REVISION_STUDENT_MONTHLY", "3");
    const on = (d: number) => takeStudentAnswer("s1", new Date(Date.UTC(2027, 0, d, 12)));
    expect([await on(1), await on(1), await on(1), await on(2), await on(3)]).toEqual([true, true, false, true, false]);
  });
});

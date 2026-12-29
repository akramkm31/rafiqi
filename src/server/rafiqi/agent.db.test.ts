/* Runs against a real, disposable database: set TEST_DATABASE_URL (see README). Skipped otherwise.
   It empties the ai_counters and ai_calls tables. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { periods } from "@/server/assistant/budget";
import { read } from "@/server/assistant/store";
import { db } from "@/server/db/client";
import { aiCalls, aiCounters } from "@/server/db/schema";
import { claudeStream } from "../../../test/claude-stream";
import { defineTool, runAgent } from "./agent";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const dir = mkdtempSync(path.join(tmpdir(), "agent-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let answers: (() => Response)[];
let sent = 0;
vi.stubGlobal("fetch", async () => answers[sent++]());
const asks = () => claudeStream([{ type: "tool_use", id: "t", name: "t", input: {} }], "tool_use");
const says = () => claudeStream([{ type: "text", text: "Voici." }], "end_turn");
const COST = 1040; // of one fake answer, see agent.test.ts

const run = (signal = new AbortController().signal, tool: () => Promise<unknown> = async () => "ok") =>
  runAgent({ system: "s", history: [{ role: "user", content: "Bonjour" }], tools: [defineTool({ name: "t", description: "t", input: z.object({}), run: tool })], signal, emit: () => {} });
const spentToday = () => read(periods(new Date()).day.key);

describe.skipIf(!url)("Rafiqi's calls against a real database", () => {
  beforeAll(async () => { await migrate(db(), { migrationsFolder: "src/server/db/migrations" }); });
  beforeEach(async () => {
    sent = 0;
    await db().delete(aiCounters);
    await db().delete(aiCalls);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const [k, v] of Object.entries({ ANTHROPIC_API_KEY: "test", TEAM_ALERT_TELEGRAM_TOKEN: "", AI_DAILY_BUDGET_USD: "15", AI_MONTHLY_BUDGET_USD: "150", AI_MAX_RETRIES: "0", AI_AGENT_DAILY_CALLS: "" })) vi.stubEnv(k, v);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("records each call as 'agent' and counts what it really cost", async () => {
    answers = [asks, says];
    expect((await run()).outcome).toBe("answered");
    expect(await db().select({ kind: aiCalls.kind, status: aiCalls.status, cost: aiCalls.costMicroUsd }).from(aiCalls))
      .toEqual([{ kind: "agent", status: "done", cost: COST }, { kind: "agent", status: "done", cost: COST }]);
    expect(await spentToday()).toBe(2 * COST);
  });

  it("stops between two calls at the daily number of calls, and keeps the money right", async () => {
    vi.stubEnv("AI_AGENT_DAILY_CALLS", "1");
    answers = [asks, says];
    await expect(run()).rejects.toMatchObject({ name: "Refused", reason: "daily_requests" });
    expect(sent).toBe(1);
    expect(await spentToday()).toBe(COST);
  });

  it("calls nothing when the money left does not cover the worst case", async () => {
    vi.stubEnv("AI_DAILY_BUDGET_USD", "0.01");
    answers = [says];
    await expect(run()).rejects.toMatchObject({ reason: "budget" });
    expect(sent).toBe(0);
    expect(await spentToday()).toBe(0);
  });

  it("leaves no call open when the student leaves during a tool", async () => {
    const student = new AbortController();
    answers = [asks, says];
    await expect(run(student.signal, () => { student.abort(); return new Promise(() => {}); })).rejects.toThrow();
    expect(await db().select({ status: aiCalls.status }).from(aiCalls)).toEqual([{ status: "done" }]);
  });

  it("counts one full answer, not the whole reservation, when it is cut on the way", async () => {
    answers = [() => claudeStream([{ type: "text", text: "Il faut" }], "end_turn", { broken: true })];
    await expect(run()).rejects.toThrow();
    const [call] = await db().select().from(aiCalls);
    expect(call.costMicroUsd).toBe(400 + 240 + 3000 * 20);
    expect(call.costMicroUsd).toBeLessThan(call.reservedMicroUsd);
    expect(await spentToday()).toBe(call.costMicroUsd);
  });

  it("keeps the whole reservation when nothing came back", async () => {
    answers = [() => { throw new TypeError("fetch failed"); }];
    await expect(run()).rejects.toThrow();
    const [call] = await db().select().from(aiCalls);
    expect(call.status).toBe("unknown");
    expect(await spentToday()).toBe(call.reservedMicroUsd);
  });
});

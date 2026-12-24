import { afterEach, describe, expect, it, vi } from "vitest";
import { askAssistant } from "@/features/assistant/ai";
import { costOf, periods, Refused, refusedResponse, worstCost } from "./budget";
import { chatCall } from "./claude";
import { limits, maxRetries } from "./config";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("cost of a call", () => {
  it("counts fresh, cached and output tokens at the model's price", () => {
    expect(costOf({ model: "claude-opus-5-5", usage: { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000 } }))
      .toEqual({ cost: 4 * (1000 + 125 + 100) + 20 * 100, inputTokens: 2100, outputTokens: 100 });
  });
  it("counts every attempt when a fallback model served, unknown models at the highest price", () => {
    const usage = { input_tokens: 1, output_tokens: 1, iterations: [{ model: "claude-opus-5-5", input_tokens: 10, output_tokens: 0 }, { model: "something-new", input_tokens: 10, output_tokens: 10 }] };
    expect(costOf({ model: "something-new", usage }).cost).toBe(4 * 10 + 10 * 10 + 50 * 10);
  });
  it("reserves more than the call can cost", () => {
    const call = chatCall({ text: "Oran", step: "place", lang: "fr", history: [] });
    const worst = worstCost(call.model, call.inputTokens, call.maxTokens, 2);
    expect(worst).toBeGreaterThan(2 * costOf({ model: call.model, usage: { input_tokens: 3000, output_tokens: call.maxTokens } }).cost);
    expect(worst).toBeLessThan(1_000_000);
  });
});

describe("limits", () => {
  it("has the audit's defaults and reads the environment", () => {
    expect(limits()).toMatchObject({ hourly: { chat: { visitor: 5, student: 30 } }, dailyBudget: 5_000_000, monthlyBudget: 50_000_000 });
    vi.stubEnv("AI_VISITOR_HOURLY", "12");
    vi.stubEnv("AI_DAILY_BUDGET_USD", "0");
    expect(limits()).toMatchObject({ hourly: { chat: { visitor: 12 } }, dailyBudget: 0 });
  });
  it("refuses a wrong value instead of lifting the limit", () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "beaucoup");
    expect(limits).toThrow(/AI_MONTHLY_BUDGET_USD/);
    vi.stubEnv("AI_MAX_RETRIES", "50");
    expect(maxRetries).toThrow();
  });
  it("uses UTC days and months", () => {
    const p = periods(new Date("2026-12-31T23:30:00Z"));
    expect([p.day.id, p.month.id, p.endOfDay.toISOString()]).toEqual(["2026-12-31", "2026-12", "2027-01-01T00:00:00.000Z"]);
  });
});

it("a spent budget sends the chat back to the local assistant", async () => {
  const res = refusedResponse(new Refused("budget"));
  expect(res.status).toBe(503);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(res));
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await askAssistant({ text: "Oran", step: "place", lang: "fr", history: [] }, new AbortController().signal)).toBeUndefined();
});

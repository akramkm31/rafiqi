import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { claudeStream } from "../../../test/claude-stream";

const budget = vi.hoisted(() => ({ reserved: [] as { kind: string; inputTokens: number }[], reported: [] as number[], refuseFrom: Infinity }));
vi.mock("@/server/assistant/budget", async (original) => {
  const real = await original<typeof import("@/server/assistant/budget")>();
  return {
    ...real,
    withBudget: async (call: { kind: string; inputTokens: number }, run: (report: (r: { usage: { output_tokens: number } }) => void) => Promise<unknown>) => {
      if (budget.reserved.length + 1 >= budget.refuseFrom) throw new real.Refused("budget");
      budget.reserved.push(call);
      return run((r) => { budget.reported.push(r.usage.output_tokens); });
    },
  };
});

import { defineTool, MAX_CALLS, runAgent, type AgentEvent } from "./agent";

type Sent = { messages: { role: string; content: { type: string; [k: string]: unknown }[] }[]; tool_choice: { type: string }; system: object[]; [k: string]: unknown };
let sent: Sent[];
let answers: (() => Response)[];
/** Each item answers one call; the last one is used again when there are more calls. */
const claude = (...list: (() => Response)[]) => { answers = list; };
// Once for the file: the SDK client keeps the fetch it was created with.
vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
  sent.push(JSON.parse(String(init.body)));
  return answers[Math.min(sent.length, answers.length) - 1]();
});
const ran = vi.fn(async ({ quoi }: { quoi: string }): Promise<unknown> => ({ found: quoi }));
const search = defineTool({ name: "chercher", description: "Search.", input: z.object({ quoi: z.string().max(20) }), run: ran });
const ask = (id = "t1", input: unknown = { quoi: "bus" }, name = "chercher") => ({ type: "tool_use" as const, id, name, input });
const say = (text: string) => ({ type: "text" as const, text });

let events: AgentEvent[];
const run = (signal = new AbortController().signal, tools = [search]) =>
  runAgent({ system: "You are Rafiqi.", context: "Student: Awa", history: [{ role: "user", content: "Bonjour" }], tools, signal, emit: (e) => events.push(e) });

beforeEach(() => {
  sent = []; events = [];
  Object.assign(budget, { reserved: [], reported: [], refuseFrom: Infinity });
  ran.mockReset().mockImplementation(async ({ quoi }) => ({ found: quoi }));
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubEnv("AI_MAX_RETRIES", "0");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("runAgent", () => {
  it("streams a simple answer, with the cached part first and the student after it", async () => {
    claude(() => claudeStream([say("Salam Awa !")], "end_turn"));
    const result = await run();
    expect(result).toMatchObject({ outcome: "answered", text: "Salam Awa !" });
    expect(events).toEqual([{ type: "text", text: "Salam " }, { type: "text", text: "Awa !" }]);
    expect(sent[0]).toMatchObject({ model: "claude-opus-5-5", stream: true, fallbacks: "default", output_config: { effort: "low" } });
    expect(sent[0].system).toEqual([{ type: "text", text: "You are Rafiqi.", cache_control: { type: "ephemeral" } }, { type: "text", text: "Student: Awa" }]);
    expect(sent[0]).not.toHaveProperty("thinking");
    // 100 fresh at 4 $, 600 cached at a tenth of it, 20 written at 20 $.
    expect(result.calls).toMatchObject([{ input: 100, cacheRead: 600, output: 20, microUsd: 1040 }]);
  });

  it("runs several tools at once and sends the reply back untouched, with all the results in one message", async () => {
    claude(
      () => claudeStream([{ type: "thinking", signature: "sig" }, say("Je regarde."), ask("a"), ask("b", { quoi: "tram" })], "tool_use"),
      () => claudeStream([say("Voici.")], "end_turn"),
    );
    const result = await run();
    expect(result).toMatchObject({ outcome: "answered", text: "Je regarde.\n\nVoici." });
    expect(events.filter((e) => e.type === "tool")).toHaveLength(2);
    const [, reply, results] = sent[1].messages;
    expect(reply.content.map((b) => b.type)).toEqual(["thinking", "text", "tool_use", "tool_use"]);
    expect(reply.content[0]).toMatchObject({ signature: "sig" });
    expect(results.content).toMatchObject([
      { type: "tool_result", tool_use_id: "a", content: '{"found":"bus"}' }, { type: "tool_result", tool_use_id: "b", content: '{"found":"tram"}' },
    ]);
    expect(budget.reserved.map((c) => c.kind)).toEqual(["agent", "agent"]);
    expect(budget.reserved[1].inputTokens).toBeGreaterThan(budget.reserved[0].inputTokens);
    expect(budget.reported).toEqual([3000, 20, 3000, 20]); // the most it can cost, then the real use
  });

  it(`stops after ${MAX_CALLS} calls, and the last one may not use tools`, async () => {
    claude(() => claudeStream([ask()], "tool_use"));
    expect(await run()).toMatchObject({ outcome: "cut", text: "" });
    expect(sent.map((s) => s.tool_choice.type)).toEqual(["auto", "auto", "auto", "none"]);
    expect(ran).toHaveBeenCalledTimes(MAX_CALLS - 1);
  });

  it.each(["max_tokens", "refusal", "pause_turn", "schema_enforcement_failed", "model_context_window_exceeded"])("never runs a tool when the reply stops on %s", async (stop) => {
    claude(() => claudeStream([say("Alors"), ask()], stop));
    const result = await run();
    expect(result.outcome).toBe(stop === "refusal" ? "refused" : "cut");
    if (stop === "refusal") expect(result.text).toBe("");
    expect(ran).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
  });

  it("refuses a wrong input or an unknown tool, and tells the model", async () => {
    claude(() => claudeStream([ask("a", { quoi: "x".repeat(21) }), ask("b", {}, "supprimer")], "tool_use"), () => claudeStream([say("Pardon.")], "end_turn"));
    await run();
    expect(ran).not.toHaveBeenCalled();
    expect(sent[1].messages[2].content).toMatchObject([{ tool_use_id: "a", is_error: true }, { tool_use_id: "b", is_error: true, content: "Unknown tool." }]);
  });

  it("hides the reason of a tool failure from the model and from the log", async () => {
    ran.mockRejectedValue(new Error("Awa Diallo, room 12"));
    claude(() => claudeStream([ask()], "tool_use"), () => claudeStream([say("Je ne sais pas.")], "end_turn"));
    expect((await run()).outcome).toBe("answered");
    expect(JSON.stringify(sent[1])).not.toContain("Diallo");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("Diallo");
  });

  it("cuts a very long tool result", async () => {
    ran.mockResolvedValue("x".repeat(100_000));
    claude(() => claudeStream([ask()], "tool_use"), () => claudeStream([say("Ok")], "end_turn"));
    await run();
    expect(JSON.stringify(sent[1]).length).toBeLessThan(10_000);
  });

  it("after a switch of model, drops what the first model thought and asked before it", async () => {
    claude(
      () => claudeStream([{ type: "thinking", signature: "old" }, say("Un"), ask("old"), { type: "fallback", from: { model: "claude-opus-5-5" }, to: { model: "claude-opus-4-8" } }, ask("new")], "tool_use"),
      () => claudeStream([say("Deux")], "end_turn"),
    );
    await run();
    const [, reply, results] = sent[1].messages;
    expect(reply.content.map((b) => b.type)).toEqual(["text", "fallback", "tool_use"]);
    expect(results.content.map((b) => b.tool_use_id)).toEqual(["new"]);
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it("stops between two calls when the budget runs out, without calling the API", async () => {
    budget.refuseFrom = 2;
    claude(() => claudeStream([ask()], "tool_use"));
    await expect(run()).rejects.toMatchObject({ name: "Refused", reason: "budget" });
    expect(sent).toHaveLength(1);
  });

  it("stops at once when the student leaves during a tool that never answers", async () => {
    const student = new AbortController();
    ran.mockImplementation(() => { setTimeout(() => student.abort(), 20); return new Promise(() => {}); });
    claude(() => claudeStream([ask()], "tool_use"));
    await expect(run(student.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(sent).toHaveLength(1);
  });

  it("does nothing for a student who already left", async () => {
    claude(() => claudeStream([say("Trop tard")], "end_turn"));
    await expect(run(AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
    expect(budget.reserved).toHaveLength(0);
  });

  it("fails when the connection drops in the middle, and counts the most the call can have cost", async () => {
    claude(() => claudeStream([say("Il faut")], "end_turn", { broken: true }));
    await expect(run()).rejects.toThrow();
    expect(events).toHaveLength(2);
    expect(budget.reported).toEqual([3000]);
  });

  it("does not change the history it was given", async () => {
    const history = Object.freeze([{ role: "user" as const, content: "Bonjour" }]) as never;
    claude(() => claudeStream([ask()], "tool_use"), () => claudeStream([say("Ok")], "end_turn"));
    await runAgent({ system: "s", history, tools: [search], signal: new AbortController().signal, emit: () => {} });
    expect(history).toHaveLength(1);
  });
});

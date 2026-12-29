import { afterEach, describe, expect, it, vi } from "vitest";
import { gemini } from "./gemini";
import { provider } from "./ia";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const answer = (body: object, status = 200) => vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json(body, { status }));
const question = { notion: "matrices", action: "explain", lang: "fr" } as const;
const done = { status: "completed", steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: "Un tableau." }] }], usage: { total_input_tokens: 90, total_output_tokens: 40, total_thought_tokens: 10 } };

describe("Gemini", () => {
  it("sends the notion only, with the key in a header, and counts thinking as output", async () => {
    const api = answer(done);
    vi.stubGlobal("fetch", api);
    const report = vi.fn();
    await expect(gemini("KEY", "gemini-3.5-flash-lite").ask(question, report)).resolves.toBe("Un tableau.");
    const [url, init] = api.mock.calls[0];
    expect(url).not.toContain("KEY");
    expect(init.headers).toMatchObject({ "x-goog-api-key": "KEY" });
    expect(JSON.parse(init.body as string)).toMatchObject({ store: false, model: "gemini-3.5-flash-lite", generation_config: { max_output_tokens: 1500 } });
    expect(report).toHaveBeenCalledWith({ model: "gemini-3.5-flash-lite", usage: { input_tokens: 90, output_tokens: 50 } });
  });

  it("fails on an HTTP error and on a cut answer, still counting what was used", async () => {
    vi.stubGlobal("fetch", answer({ error: { message: "quota" } }, 429));
    await expect(gemini("KEY", "m").ask(question, vi.fn())).rejects.toThrow("Gemini 429: quota");
    vi.stubGlobal("fetch", answer({ ...done, status: "incomplete" }));
    const report = vi.fn();
    await expect(gemini("KEY", "m").ask(question, report)).rejects.toThrow("incomplete");
    expect(report).toHaveBeenCalled();
  });

  it("needs a key, and never serves in production", () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(provider()).toBeUndefined();
    vi.stubEnv("GEMINI_API_KEY", "KEY");
    expect(provider()?.call.model).toBe("gemini-3.5-flash-lite");
    vi.stubEnv("NODE_ENV", "production");
    expect(provider()).toBeUndefined();
  });
});

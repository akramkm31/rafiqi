import { afterEach, describe, expect, it, vi } from "vitest";
import { askClaude } from "@/server/assistant/claude";

const facts = {
  name: "Ibrahim", role: null, origin: null, country: "SN", arrival: null, city: "oran",
  university: null, field: "cs", seeking: [], offering: [], next: null,
};

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("askClaude", () => {
  it("sends a structured-output request and reads the result (no network)", async () => {
    let sent: Record<string, unknown> = {};
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return Response.json({
        id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5",
        content: [{ type: "text", text: JSON.stringify({ facts, reply: "" }) }],
        stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 },
      });
    }));

    const result = await askClaude({ text: "Ibrahim, Sénégal, info à Oran", step: "name", lang: "fr", history: [] });

    expect(result.facts).toEqual(facts);
    expect(sent).toMatchObject({ model: "claude-opus-5-5", fallbacks: "default", output_config: { effort: "low", format: { type: "json_schema" } } });
  });
});

import Anthropic from "@anthropic-ai/sdk";
import { aiRequestSchema, staysOnDevice } from "@/features/assistant/ai";
import { Refused, refusedResponse, withBudget } from "@/server/assistant/budget";
import { askClaude, chatCall } from "@/server/assistant/claude";
import { takeClientQuota } from "@/server/assistant/rateLimit";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";

/** Public: POST /api/assistant with one free-text message from the welcome chat. */
export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("assistant: ANTHROPIC_API_KEY is not set, the chat is using the local parser");
    return Response.json({ error: "assistant_not_configured" }, { status: 503 });
  }
  if (!admit("assistant", clientIp(request))) return Response.json({ error: "rate_limited" }, { status: 429 }); // spares the database
  let allowed: boolean;
  try {
    allowed = await takeClientQuota("chat", request);
  } catch (error) {
    // Without the shared counters there is no limit to enforce, so nothing is sent to Claude.
    console.error("assistant: quota store unavailable:", error instanceof Error ? error.name : "error");
    return Response.json({ error: "assistant_unavailable" }, { status: 503 });
  }
  if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });
  const raw = await readJson(request, 64_000).catch((e: unknown) => e);
  if (raw instanceof BodyRefused) return Response.json({ error: "bad_request" }, { status: raw.status });
  const body = aiRequestSchema.safeParse(raw);
  // The browser filters first; this second check covers old pages and the earlier messages sent as context.
  if (!body.success || [body.data.text, ...body.data.history.map((h) => h.student)].some((text) => staysOnDevice(body.data.step, text))) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  try {
    const result = await withBudget(chatCall(body.data), (report) => askClaude(body.data, report));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Refused) return refusedResponse(error);
    // Never log the student's message.
    const detail = error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error instanceof Error ? error.name : "unknown error";
    console.error("assistant: Claude call failed:", detail);
    return Response.json({ error: "assistant_unavailable" }, { status: 502 });
  }
}

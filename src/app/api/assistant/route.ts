import Anthropic from "@anthropic-ai/sdk";
import { aiRequestSchema, staysOnDevice } from "@/features/assistant/ai";
import { askClaude } from "@/server/assistant/claude";
import { chatBudget } from "@/server/assistant/rateLimit";
import { clientIp, readJson } from "@/server/http";

/** Public: POST /api/assistant with one free-text message from the welcome chat. */
export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("assistant: ANTHROPIC_API_KEY is not set, the chat is using the local parser");
    return Response.json({ error: "assistant_not_configured" }, { status: 503 });
  }
  if (!chatBudget.client(clientIp(request))) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = aiRequestSchema.safeParse(await readJson(request, 64_000).catch(() => null));
  // The browser filters first; this second check covers old pages and the earlier messages sent as context.
  if (!body.success || [body.data.text, ...body.data.history.map((h) => h.student)].some((text) => staysOnDevice(body.data.step, text))) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (!chatBudget.total()) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    return Response.json(await askClaude(body.data), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Never log the student's message.
    const detail = error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error instanceof Error ? error.name : "unknown error";
    console.error("assistant: Claude call failed:", detail);
    return Response.json({ error: "assistant_unavailable" }, { status: 502 });
  }
}

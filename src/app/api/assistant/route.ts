import Anthropic from "@anthropic-ai/sdk";
import { connection } from "next/server";
import { aiRequestSchema, staysOnDevice } from "@/features/assistant/ai";
import { Refused, refusedResponse, withBudget } from "@/server/assistant/budget";
import { askClaude, chatCall } from "@/server/assistant/claude";
import { takeClientQuota } from "@/server/assistant/rateLimit";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { hasConsent } from "@/server/members/consent";
import { getStudent } from "@/server/members/session";

/** Public: says whether there is an assistant to agree to. */
export async function GET() {
  await connection(); // the key is read at request time, not at build
  return Response.json({ available: Boolean(process.env.ANTHROPIC_API_KEY && process.env.DATABASE_URL) }, { headers: { "Cache-Control": "no-store" } });
}

/** Public: POST /api/assistant with one free-text message from the welcome chat. */
export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("assistant: ANTHROPIC_API_KEY is not set, the chat is using the local parser");
    return Response.json({ error: "assistant_not_configured" }, { status: 503 });
  }
  if (!admit("assistant", clientIp(request))) return Response.json({ error: "rate_limited" }, { status: 429 }); // spares the database
  // Checked here too: a direct call without the consent sends nothing.
  if (!(await hasConsent(request, "assistant", await getStudent(request)).catch(() => false))) return Response.json({ error: "consent" }, { status: 403 });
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
  // The browser filters first; this second check covers old pages and direct calls.
  if (!body.success || staysOnDevice(body.data.step, body.data.text)) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  try {
    const result = await withBudget(chatCall(body.data), (report) => askClaude(body.data, report));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Refused) return refusedResponse(error);
    // Never log the student's message, nor the API's own text, which can quote it.
    const detail = error instanceof Anthropic.APIError ? `${error.status ?? "network"} ${error.name}` : error instanceof Error ? error.name : "unknown error";
    console.error("assistant: Claude call failed:", detail);
    return Response.json({ error: "assistant_unavailable" }, { status: 502 });
  }
}

import Anthropic from "@anthropic-ai/sdk";
import { cardRequestSchema } from "@/features/verification/cardAi";
import { allow } from "@/server/assistant/rateLimit";
import { clientIp, readJson } from "@/server/http";
import { readCardImage } from "@/server/card/claude";

/** Public: POST /api/card with a card photo the student agreed to have read by Claude. Nothing is kept. */
export async function POST(request: Request) {
  const body = cardRequestSchema.safeParse(await readJson(request, 6_000_000).catch(() => null));
  if (!body.success) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("card: ANTHROPIC_API_KEY is not set, cards cannot be read with Claude");
    return Response.json({ error: "not_configured" }, { status: 503 });
  }
  const who = clientIp(request);
  if (!allow(`card:${who}`)) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    return Response.json(await readCardImage(body.data.image), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Never log the photo or what was read from it.
    const detail = error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error instanceof Error ? error.name : "unknown error";
    console.error("card: Claude call failed:", detail);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}

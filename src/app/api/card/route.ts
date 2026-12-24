import Anthropic from "@anthropic-ai/sdk";
import { connection } from "next/server";
import { cardRequestSchema } from "@/features/verification/cardAi";
import { cardBudget } from "@/server/assistant/rateLimit";
import { clientIp, readJson } from "@/server/http";
import { readCardImage } from "@/server/card/claude";

/** Public: GET /api/card says whether photos can be read by Claude, so the scanner only asks to send one when it can be. */
export async function GET() {
  await connection(); // the key is read at request time, not at build
  return Response.json({ available: Boolean(process.env.ANTHROPIC_API_KEY) }, { headers: { "Cache-Control": "no-store" } });
}

/** Public: POST /api/card with a card photo the student agreed to have read by Claude. Nothing is kept. */
export async function POST(request: Request) {
  // Everything cheap comes before the body: a refused photo is never read.
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("card: ANTHROPIC_API_KEY is not set, cards cannot be read with Claude");
    return Response.json({ error: "not_configured" }, { status: 503 });
  }
  if (!cardBudget.client(clientIp(request))) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = cardRequestSchema.safeParse(await readJson(request, 6_000_000).catch(() => null));
  if (!body.success) return Response.json({ error: "bad_request" }, { status: 400 });
  // Every JPEG starts with FF D8 FF, "/9j/" in base64.
  if (!body.data.image.startsWith("/9j/")) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!cardBudget.total()) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    return Response.json(await readCardImage(body.data.image), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Never log the photo or what was read from it.
    const detail = error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error instanceof Error ? error.name : "unknown error";
    console.error("card: Claude call failed:", detail);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}

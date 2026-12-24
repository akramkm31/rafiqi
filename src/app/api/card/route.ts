import Anthropic from "@anthropic-ai/sdk";
import { connection } from "next/server";
import { cardRequestSchema } from "@/features/verification/cardAi";
import { Refused, refusedResponse, withBudget } from "@/server/assistant/budget";
import { takeClientQuota } from "@/server/assistant/rateLimit";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit, cardGate } from "@/server/intake";
import { hasConsent } from "@/server/members/consent";
import { getStudent } from "@/server/members/session";
import { cardCall, readCardImage } from "@/server/card/claude";

/** Public: GET /api/card says whether photos can be read by Claude, so the scanner only asks to send one when it can be. */
export async function GET() {
  await connection(); // the key is read at request time, not at build
  // The quotas live in the database: without it nothing is sent to Claude, so do not ask for a photo.
  return Response.json({ available: Boolean(process.env.ANTHROPIC_API_KEY && process.env.DATABASE_URL) }, { headers: { "Cache-Control": "no-store" } });
}

/** Public: POST /api/card with a card photo the student agreed to have read by Claude. Nothing is kept. */
export async function POST(request: Request) {
  // Everything cheap comes before the body: a refused photo is never read.
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("card: ANTHROPIC_API_KEY is not set, cards cannot be read with Claude");
    return Response.json({ error: "not_configured" }, { status: 503 });
  }
  const address = clientIp(request);
  if (!admit("card", address)) return Response.json({ error: "rate_limited" }, { status: 429 }); // spares the database
  // The lasting consent about identity, on top of the yes given for this very photo (in the body).
  if (!(await hasConsent(request, "identity", await getStudent(request)).catch(() => false))) return Response.json({ error: "consent" }, { status: 403 });
  let allowed: boolean;
  try {
    allowed = await takeClientQuota("card", request);
  } catch (error) {
    // Without the shared counters there is no limit to enforce, so nothing is sent to Claude.
    console.error("card: quota store unavailable:", error instanceof Error ? error.name : "error");
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  if (!allowed) return Response.json({ error: "rate_limited" }, { status: 429 });
  const release = cardGate(address);
  if (!release) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "10" } });
  try {
    return await read(request);
  } finally {
    release();
  }
}

async function read(request: Request) {
  const raw = await readJson(request, 6_000_000).catch((e: unknown) => e);
  if (raw instanceof BodyRefused) return Response.json({ error: "bad_request" }, { status: raw.status });
  const body = cardRequestSchema.safeParse(raw);
  if (!body.success) return Response.json({ error: "bad_request" }, { status: 400 });
  // Every JPEG starts with FF D8 FF, "/9j/" in base64.
  if (!body.data.image.startsWith("/9j/")) return Response.json({ error: "bad_request" }, { status: 400 });

  try {
    const result = await withBudget(cardCall(), (report) => readCardImage(body.data.image, report));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Refused) return refusedResponse(error);
    // Never log the photo, what was read from it, nor the API's own text.
    const detail = error instanceof Anthropic.APIError ? `${error.status ?? "network"} ${error.name}` : error instanceof Error ? error.name : "unknown error";
    console.error("card: Claude call failed:", detail);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}

import { z } from "zod";
import { BodyRefused, clientIp, fromOurPage, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { createLimiter } from "@/server/limit";
import { accessCookie, clearAccessCookie, codeFrom, isOnline, readCode } from "@/server/revision/access";

/** Entering the revision assistant with an access code. The code is never logged. */
const schema = z.strictObject({ code: z.string().trim().min(1).max(40), adult: z.literal(true), google: z.literal(true) });
/** Wrong codes only: a campus shares one address. The 50 bits of a code do the rest. */
const wrong = createLimiter(20, 15 * 60_000);
const reply = (body: object, status = 200, cookie?: string) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(cookie && { "Set-Cookie": cookie }) } });

export async function GET(request: Request) {
  // `needed` is false on a developer's computer only, where the tutor opens without a code. A built app that still
  // lacks a setting keeps its entrance closed instead of showing the page to anyone.
  return reply({ needed: isOnline() || process.env.NODE_ENV === "production", inside: isOnline() && codeFrom(request) !== undefined });
}

export async function POST(request: Request) {
  if (!isOnline()) return reply({ error: "closed" }, 404);
  const address = clientIp(request);
  if (!admit("revision-acces", address)) return reply({ error: "limit" }, 429);
  if (!fromOurPage(request)) return reply({ error: "origin" }, 403);
  try {
    const body = schema.safeParse(await readJson(request, 1_000));
    if (!body.success) return reply({ error: "validation" }, 400);
    if (!wrong.take(address)) return reply({ error: "limit" }, 429);
    const n = readCode(body.data.code);
    if (!n) return reply({ error: "code" }, 403);
    wrong.release(address);
    return reply({ ok: true }, 200, accessCookie(n));
  } catch (e) {
    if (e instanceof BodyRefused) return reply({ error: "validation" }, e.status);
    throw e;
  }
}

export async function DELETE(request: Request) {
  if (!fromOurPage(request)) return reply({ error: "origin" }, 403);
  return reply({ ok: true }, 200, clearAccessCookie());
}

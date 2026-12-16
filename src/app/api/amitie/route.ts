import { connection } from "next/server";
import { acceptancesFor, acceptRequest, createRequest, deleteRequest, FriendsError, listRequests, reportRequest } from "@/server/friends/store";

const headers = { "Cache-Control": "no-store" };

const hits = new Map<string, number[]>();
function limit(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 15 * 60_000);
  if (recent.length >= 20) throw new FriendsError("limit", 429);
  if (hits.size > 5000) hits.clear();
  hits.set(key, [...recent, now]);
}

function failure(e: unknown) {
  if (e instanceof FriendsError) return Response.json({ error: e.code }, { status: e.status, headers });
  console.error("amitie:", e);
  return Response.json({ error: "server" }, { status: 500, headers });
}

/** Public: every published friendship request, without any contact details. */
export async function GET(request: Request) {
  await connection();
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "rapide" && kind !== "amitie") return Response.json({ error: "invalid" }, { status: 400, headers });
  try {
    return Response.json({ requests: await listRequests(kind) }, { headers });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  try {
    const raw = await request.text();
    if (raw.length > 10_000) throw new FriendsError("invalid", 413);
    let b: unknown;
    try { b = JSON.parse(raw); } catch { throw new FriendsError("invalid", 400); }
    if (typeof b !== "object" || b === null) throw new FriendsError("invalid", 400);
    const body = b as Record<string, unknown>;
    if (body.op !== "responses") limit(ip);
    switch (body.op) {
      case "create": return Response.json(await createRequest(body), { headers });
      case "accept": await acceptRequest(body); break;
      case "responses": return Response.json({ responses: await acceptancesFor(body) }, { headers });
      case "delete": await deleteRequest(body); break;
      case "report": await reportRequest(body, ip); break;
      default: throw new FriendsError("invalid", 400);
    }
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    return failure(e);
  }
}

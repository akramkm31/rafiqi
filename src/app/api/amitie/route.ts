import { connection } from "next/server";
import { clientIp, readJson, TooLarge } from "@/server/http";
import { acceptancesFor, acceptRequest, countRequests, createRequest, deleteRequest, FriendsError, grantConsent, listRequests, ownRequest, reportRequest } from "@/server/friends/store";
import { take, type Action } from "@/server/friends/limits";
import { createLimiter } from "@/server/limit";
import { getStudent } from "@/server/members/session";

const headers = { "Cache-Control": "no-store" };

const sends = createLimiter(20, 15 * 60_000);
function limit(key: string) {
  if (!sends.take(key)) throw new FriendsError("limit", 429);
}

function failure(e: unknown) {
  if (e instanceof TooLarge) return Response.json({ error: "invalid" }, { status: 413, headers });
  if (e instanceof FriendsError) return Response.json({ error: e.code }, { status: e.status, headers });
  console.error("amitie:", e);
  return Response.json({ error: "server" }, { status: 500, headers });
}

/** Signed-in students get the pseudonymous list. Anyone else learns only how many requests there are. */
export async function GET(request: Request) {
  await connection();
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "rapide" && kind !== "amitie") return Response.json({ error: "invalid" }, { status: 400, headers });
  try {
    const ip = clientIp(request);
    const who = await getStudent(request);
    if (!who) {
      if (!(await take("count", ip, ip))) throw new FriendsError("limit", 429);
      return Response.json({ error: "unauthorized", count: await countRequests(kind) }, { status: 401, headers });
    }
    if (!(await take("list", who.id, ip))) throw new FriendsError("limit", 429);
    return Response.json({ requests: await listRequests(kind) }, { headers });
  } catch (e) {
    return failure(e);
  }
}

/** The signed-in student, within their limit and their address's. Identity never comes from the request body. */
async function student(request: Request, action: Action, ip: string) {
  const who = await getStudent(request);
  if (!who) throw new FriendsError("unauthorized", 401);
  if (!(await take(action, who.id, ip))) throw new FriendsError("limit", 429);
  return who;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  try {
    const b = await readJson(request, 20_000);
    if (typeof b !== "object" || b === null) throw new FriendsError("invalid", 400);
    const body = b as Record<string, unknown>;
    switch (body.op) {
      case "create": return Response.json(await createRequest(body, await student(request, "create", ip)), { headers });
      case "accept": await acceptRequest(body, await student(request, "accept", ip)); break;
      case "report": await reportRequest(body, await student(request, "report", ip)); break;
      // These three are proven by the post's secret token, so an author can always read and withdraw.
      case "responses": {
        const responses = await acceptancesFor(body, await getStudent(request));
        return Response.json({ responses, ...(await ownRequest(body)) }, { headers });
      }
      case "consent": limit(ip); await grantConsent(body); break;
      case "delete": limit(ip); await deleteRequest(body); break;
      default: throw new FriendsError("invalid", 400);
    }
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    return failure(e);
  }
}

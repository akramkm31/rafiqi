import { connection } from "next/server";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { logError } from "@/server/log";
import { acceptancesFor, acceptRequest, countRequests, createRequest, deleteRequest, FriendsError, grantConsent, listRequests, ownPosts, ownRequest, reportRequest } from "@/server/friends/store";
import { take, type Action } from "@/server/friends/limits";
import { takeSendTry } from "@/server/members/limits";
import { getStudent } from "@/server/members/session";

const headers = { "Cache-Control": "no-store" };

async function limit(address: string) {
  if (!(await takeSendTry("amitie", address))) throw new FriendsError("limit", 429);
}

function failure(e: unknown) {
  if (e instanceof BodyRefused) return Response.json({ error: "invalid" }, { status: e.status, headers });
  if (e instanceof FriendsError) return Response.json({ error: e.code }, { status: e.status, headers });
  logError("amitie", e);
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
    if (!admit("amitie", ip)) throw new FriendsError("limit", 429);
    const b = await readJson(request, 20_000);
    if (typeof b !== "object" || b === null) throw new FriendsError("invalid", 400);
    const body = b as Record<string, unknown>;
    switch (body.op) {
      case "create": return Response.json(await createRequest(body, await student(request, "create", ip)), { headers });
      case "accept": await acceptRequest(body, await student(request, "accept", ip)); break;
      case "report": await reportRequest(body, await student(request, "report", ip)); break;
      case "mine": return Response.json({ mine: await ownPosts(await student(request, "list", ip)) }, { headers });
      // Proven by the post's secret token or by the author's session, so an author can always read and withdraw.
      case "responses": {
        const who = await getStudent(request);
        return Response.json({ responses: await acceptancesFor(body, who), ...(await ownRequest(body, who)) }, { headers });
      }
      case "delete": await limit(ip); await deleteRequest(body, await getStudent(request)); break;
      // Publishing needs a known student as well as the token.
      case "consent": {
        await limit(ip);
        const who = await getStudent(request);
        if (!who) throw new FriendsError("unauthorized", 401);
        await grantConsent(body, who);
        break;
      }
      default: throw new FriendsError("invalid", 400);
    }
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    return failure(e);
  }
}

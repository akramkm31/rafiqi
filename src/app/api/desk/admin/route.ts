import { connection } from "next/server";
import { clientIp, readJson, TooLarge } from "@/server/http";
import { listStoredOffers, publishStoredOffer, unpublishStoredOffer } from "@/server/desk/offers";
import { TICKET_STATUSES, type TicketStatus } from "@/features/support/schema";
import { checkKey, clearCookie, isAdmin, sessionCookie } from "@/server/desk/auth";
import { adminData, announce, DeskError, deleteTicket, setStatus, teamReply, unannounce } from "@/server/desk/store";
import { addMember, listMembers, removeMember } from "@/server/desk/members";
import { adminListRequests, adminRemoveRequest } from "@/server/friends/store";

const headers = { "Cache-Control": "no-store" };

const fails = new Map<string, number[]>();

function failure(e: unknown) {
  if (e instanceof TooLarge) return Response.json({ error: "validation" }, { status: 413, headers });
  if (e instanceof DeskError) return Response.json({ error: e.code }, { status: e.status, headers });
  console.error("desk admin:", e);
  return Response.json({ error: "server" }, { status: 500, headers });
}

export async function GET(request: Request) {
  await connection();
  try {
    if (!(await isAdmin(request))) throw new DeskError("unauthorized", 401);
    return Response.json({ ...(await adminData()), requests: await adminListRequests(), members: await listMembers(), offers: await listStoredOffers() }, { headers });
  } catch (e) {
    return failure(e);
  }
}

const text = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > max) throw new DeskError("validation", 400);
  return s;
};

export async function POST(request: Request) {
  try {
    const b = (await readJson(request, 40_000)) as Record<string, unknown> | null;
    if (!b || typeof b !== "object") throw new DeskError("validation", 400);
    if (b.op === "login") {
      const ip = clientIp(request), now = Date.now();
      const recent = (fails.get(ip) ?? []).filter((t) => now - t < 15 * 60_000);
      if (recent.length >= 10) throw new DeskError("limit", 429);
      if (!checkKey(b.key)) {
        if (fails.size > 5000) fails.clear();
        fails.set(ip, [...recent, now]);
        throw new DeskError("unauthorized", 401);
      }
      fails.delete(ip);
      return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": await sessionCookie() } });
    }
    if (b.op === "logout") return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": clearCookie() } });
    if (!(await isAdmin(request))) throw new DeskError("unauthorized", 401);
    switch (b.op) {
      case "reply": await teamReply(text(b.id, 64), text(b.message, 4000)); break;
      case "status": {
        if (!(TICKET_STATUSES as readonly unknown[]).includes(b.status)) throw new DeskError("validation", 400);
        await setStatus(text(b.id, 64), b.status as TicketStatus);
        break;
      }
      case "delete": {
        const id = text(b.id, 64);
        await deleteTicket(id);
        // Its offer could no longer be edited or withdrawn from here, so it goes with it.
        if ((await listStoredOffers()).some((o) => o.ticketId === id)) await unpublishStoredOffer(id);
        break;
      }
      case "announce": await announce(text(b.title, 140), text(b.body, 2000)); break;
      case "unannounce": await unannounce(text(b.id, 64)); break;
      case "removeRequest": if (!(await adminRemoveRequest(text(b.id, 64)))) throw new DeskError("unknown", 404); break;
      case "offerPublish": await publishStoredOffer(b); break;
      case "offerUnpublish": await unpublishStoredOffer(text(b.ticketId, 64)); break;
      case "memberAdd": await addMember(b); break;
      case "memberRemove": await removeMember(text(b.id, 64)); break;
      default: throw new DeskError("validation", 400);
    }
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    return failure(e);
  }
}

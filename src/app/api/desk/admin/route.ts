import { connection } from "next/server";
import { clientIp, readJson, TooLarge } from "@/server/http";
import { listStoredOffers, publishStoredOffer, unpublishStoredOffer } from "@/server/desk/offers";
import { TICKET_STATUSES, type TicketStatus } from "@/features/support/schema";
import { checkLogin, clearCookie, endSession, isAdmin, isConfigured, logAdmin, sessionCookie } from "@/server/desk/auth";
import { adminData, announce, DeskError, deleteTicket, setStatus, teamReply, unannounce } from "@/server/desk/store";
import { addMember, adminMembers, issueActivationCode, removeMember } from "@/server/desk/members";
import { adminHideRequest, adminKeepRequest, adminListRequests, adminRemoveRequest } from "@/server/friends/store";
import { releaseAdminTry, takeAdminTry } from "@/server/members/limits";

const headers = { "Cache-Control": "no-store" };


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
    await logAdmin(request, clientIp(request), "read");
    return Response.json({ ...(await adminData()), requests: await adminListRequests(), members: await adminMembers(), offers: await listStoredOffers() }, { headers });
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
      const ip = clientIp(request);
      if (!isConfigured()) return Response.json({ error: "unconfigured" }, { status: 503, headers });
      const account = typeof b.id === "string" ? b.id.trim().toLowerCase().slice(0, 40) : "";
      if (!(await takeAdminTry(ip, account))) throw new DeskError("limit", 429);
      const who = await checkLogin(b.id, b.password, b.otp);
      if (!who) {
        await logAdmin(request, ip, "login.failed");
        throw new DeskError("unauthorized", 401);
      }
      await releaseAdminTry(ip, account);
      await logAdmin(request, ip, "login", undefined, who);
      return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": await sessionCookie(who) } });
    }
    if (b.op === "logout") {
      // The session ends first: a journal that cannot be written must not leave it open.
      const signedIn = await isAdmin(request);
      await endSession(request);
      if (signedIn) await logAdmin(request, clientIp(request), "logout").catch((e) => console.error("desk admin: logout not logged", e));
      return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": clearCookie() } });
    }
    if (!(await isAdmin(request))) throw new DeskError("unauthorized", 401);
    await logAdmin(request, clientIp(request), String(b.op).slice(0, 40), typeof (b.id ?? b.ticketId) === "string" ? String(b.id ?? b.ticketId).slice(0, 64) : undefined);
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
      case "hideRequest": if (!(await adminHideRequest(text(b.id, 64)))) throw new DeskError("unknown", 404); break;
      case "keepRequest": if (!(await adminKeepRequest(text(b.id, 64)))) throw new DeskError("unknown", 404); break;
      case "offerPublish": await publishStoredOffer(b); break;
      case "offerUnpublish": await unpublishStoredOffer(text(b.ticketId, 64)); break;
      case "memberAdd": await addMember(b); break;
      case "memberCode": return Response.json({ ok: true, code: await issueActivationCode(text(b.id, 64)) }, { headers });
      case "memberRemove": await removeMember(text(b.id, 64)); break;
      default: throw new DeskError("validation", 400);
    }
    return Response.json({ ok: true }, { headers });
  } catch (e) {
    return failure(e);
  }
}

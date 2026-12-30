import { connection } from "next/server";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { logError } from "@/server/log";
import { listStoredOffers, publishStoredOffer, unpublishStoredOffer } from "@/server/desk/offers";
import { TICKET_STATUSES, type TicketStatus } from "@/features/support/schema";
import { adminLog, checkLogin, clearCookie, endSession, getSession, isConfigured, logAdmin, logRead, roleOf, sessionCookie } from "@/server/desk/auth";
import { can, canSeeTicket, isConfidential, permissionsOf, type DeskRole, type Permission } from "@/server/desk/permissions";
import { adminData, announce, DeskError, deleteTicket, Hidden, setStatus, teamReply, unannounce, type AdminTicket } from "@/server/desk/store";
import { releaseAdminTry, takeAdminTry } from "@/server/members/limits";
import { addMember, adminMembers, issueActivationCode, removeMember, setVerified } from "@/server/desk/members";
import { adminHideRequest, adminKeepRequest, adminListRequests, adminRemoveRequest, forgetStudent } from "@/server/friends/store";
import { createLimiter } from "@/server/limit";
import { eraseRafiqi } from "@/server/rafiqi/store";
import { acknowledge, adminAlerts, closeAlert } from "@/server/sos/store";
import { health } from "@/server/storage/maintain";

const headers = { "Cache-Control": "no-store" };

/** Refusals without a session are logged a few times per address: a visitor must not be able to fill the disk. */
const strangers = createLimiter(10, 15 * 60_000);

/** The permission each operation needs. An operation that is not here does not exist. */
const OPERATIONS: Record<string, Permission> = {
  reply: "tickets.read",
  status: "tickets.read",
  delete: "records.delete",
  announce: "announcements.manage",
  unannounce: "announcements.manage",
  removeRequest: "records.delete",
  hideRequest: "publications.moderate",
  keepRequest: "publications.moderate",
  offerPublish: "offers.manage",
  offerUnpublish: "offers.manage",
  memberAdd: "members.manage",
  memberRemove: "members.manage",
  memberCode: "members.manage",
  memberVerify: "members.manage",
  sosAck: "tickets.confidential",
  sosClose: "tickets.confidential",
};

async function session(request: Request, action: string) {
  const who = await getSession(request);
  if (who) return who;
  const ip = clientIp(request);
  if (request.headers.get("cookie")?.includes("rafiqi_admin=") && strangers.take(ip)) await logAdmin(request, ip, { action, outcome: "denied" });
  throw new DeskError("unauthorized", 401);
}

/** Only what this role may see leaves the server. */
async function dataFor(role: DeskRole) {
  const { tickets, announcements } = await adminData();
  return {
    tickets: tickets.filter((t) => canSeeTicket(role, t)),
    announcements: can(role, "announcements.manage") ? announcements : [],
    requests: can(role, "publications.moderate") ? await adminListRequests() : [],
    members: can(role, "members.manage") ? await adminMembers() : [],
    offers: can(role, "offers.manage") ? await listStoredOffers() : [],
    alerts: can(role, "tickets.confidential") ? await adminAlerts() : [],
    health: can(role, "audit.read") ? await health() : undefined,
  };
}

function failure(e: unknown) {
  if (e instanceof BodyRefused) return Response.json({ error: "validation" }, { status: e.status, headers });
  if (e instanceof DeskError) return Response.json({ error: e.code }, { status: e.status, headers });
  logError("desk admin", e);
  return Response.json({ error: "server" }, { status: 500, headers });
}

export async function GET(request: Request) {
  await connection();
  try {
    const ip = clientIp(request);
    if (!admit("admin-read", ip)) throw new DeskError("limit", 429);
    const journal = new URL(request.url).searchParams.get("view") === "journal";
    const who = await session(request, journal ? "audit.read" : "read");
    if (journal) {
      if (!can(who.role, "audit.read")) {
        await logAdmin(request, ip, { action: "audit.read", outcome: "denied" });
        throw new DeskError("forbidden", 403);
      }
      await logAdmin(request, ip, { action: "audit.read", outcome: "ok" });
      return Response.json(await adminLog(), { headers });
    }
    const data = await dataFor(who.role);
    const seen = data.tickets.map((t) => `${t.id}${t.updatedAt}`).join() + data.members.map((m) => m.id).join() + data.requests.map((r) => `${r.id}${r.reports}`).join();
    await logRead(request, ip, seen, { tickets: data.tickets.length, confidential: data.tickets.filter(isConfidential).length });
    return Response.json({ me: { id: who.id, role: who.role, permissions: permissionsOf(who.role) }, ...data }, { headers });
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
    if (!admit("admin", clientIp(request))) throw new DeskError("limit", 429);
    const b = (await readJson(request, 40_000)) as Record<string, unknown> | null;
    if (!b || typeof b !== "object") throw new DeskError("validation", 400);
    if (b.op === "login") {
      const ip = clientIp(request);
      if (!isConfigured()) return Response.json({ error: "unconfigured" }, { status: 503, headers });
      const account = typeof b.id === "string" ? b.id.trim().toLowerCase().slice(0, 40) : "";
      if (!(await takeAdminTry(ip, account))) throw new DeskError("limit", 429);
      const who = await checkLogin(b.id, b.password, b.otp);
      if (!who) {
        await logAdmin(request, ip, { action: "login", outcome: "failed" });
        throw new DeskError("unauthorized", 401);
      }
      await releaseAdminTry(ip, account);
      if (!roleOf(who)) {
        await logAdmin(request, ip, { action: "login", outcome: "denied", who });
        throw new DeskError("forbidden", 403);
      }
      await logAdmin(request, ip, { action: "login", outcome: "ok", who });
      return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": await sessionCookie(who) } });
    }
    if (b.op === "logout") {
      // The session ends first: a journal that cannot be written must not leave it open.
      const who = await getSession(request);
      await endSession(request);
      if (who) await logAdmin(request, clientIp(request), { action: "logout", outcome: "ok", who: who.id }).catch((e: unknown) => logError("desk admin: logout not logged", e));
      return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": clearCookie() } });
    }
    const op = String(b.op).slice(0, 40);
    const who = await session(request, op);
    const ip = clientIp(request);
    const target = typeof (b.id ?? b.ticketId) === "string" ? String(b.id ?? b.ticketId) : undefined;
    const log = (outcome: "allowed" | "ok" | "denied" | "failed") => logAdmin(request, ip, { action: op, target, outcome });
    if (!Object.hasOwn(OPERATIONS, op)) {
      await log("denied");
      throw new DeskError("validation", 400);
    }
    if (!can(who.role, OPERATIONS[op])) {
      await log("denied");
      throw new DeskError("forbidden", 403);
    }
    // Written before the change: if the log cannot be written, nothing is changed.
    await log("allowed");
    let result: { code?: string } = {};
    try {
      if (op === "memberCode") result = { code: await issueActivationCode(text(b.id, 64)) };
      else await run(op, b, (t) => canSeeTicket(who.role, t), who.id);
    } catch (e) {
      await log(e instanceof Hidden ? "denied" : "failed");
      throw e;
    }
    await log("ok");
    return Response.json({ ok: true, ...result }, { headers });
  } catch (e) {
    return failure(e);
  }
}

async function run(op: string, b: Record<string, unknown>, maySee: (t: AdminTicket) => boolean, by: string) {
  switch (op) {
    case "reply": await teamReply(text(b.id, 64), text(b.message, 4000), maySee); break;
    case "status": {
      if (!(TICKET_STATUSES as readonly unknown[]).includes(b.status)) throw new DeskError("validation", 400);
      await setStatus(text(b.id, 64), b.status as TicketStatus, maySee);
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
    case "sosAck": await acknowledge(text(b.id, 64), by); break;
    case "sosClose": await closeAlert(text(b.id, 64), by); break;
    case "memberVerify": {
      if (typeof b.verified !== "boolean") throw new DeskError("validation", 400);
      await setVerified(text(b.id, 64), b.verified, by);
      break;
    }
    case "memberAdd": await addMember(b); break;
    case "memberRemove": {
      const id = text(b.id, 64);
      await removeMember(id); // first: it ends their sessions, so nothing new can be posted
      await forgetStudent(id);
      await eraseRafiqi(id);
      break;
    }
  }
}

import { connection } from "next/server";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { logError } from "@/server/log";
import { isPartnerRequest, newTicketSchema, receiptsSchema, replySchema } from "@/features/support/schema";
import { sendKeySchema } from "@/lib/sendKey";
import { alertTeam } from "@/server/desk/alert";
import { addStudentReply, announcements, createTicket, DeskError, isUrgent, ticketsFor } from "@/server/desk/store";
import { hasConsent } from "@/server/members/consent";
import { takeSendTry } from "@/server/members/limits";
import { getStudent } from "@/server/members/session";
import { takeQuota, type QuotaKind } from "@/server/storage/quota";
import type { Member } from "@/server/desk/members";

const headers = { "Cache-Control": "no-store" };

/**
 * A short limit per address (a campus shares one, so it is generous), then the longer quota of this person for this
 * kind of request. Reports have their own of both. If counting itself fails (a full disk), a report still goes through.
 */
async function limit(request: Request, kind: QuotaKind, student: Member | undefined) {
  const address = clientIp(request);
  try {
    if (!(await takeSendTry(kind === "urgent" ? "urgent" : "desk", address))) throw new DeskError("limit", 429);
    if (!(await takeQuota(kind, { student: student?.id, address }))) throw new DeskError("quota", 429);
  } catch (e) {
    if (e instanceof DeskError || kind !== "urgent") throw e;
    logError("desk: could not count a report, letting it through", e);
  }
}

/** A session that cannot be read must not stop a request: it is then an anonymous one. */
const studentOf = (request: Request) => getStudent(request).catch((e: unknown) => { logError("desk: session not read", e); return undefined; });

function failure(e: unknown) {
  if (e instanceof BodyRefused) return Response.json({ error: "validation" }, { status: e.status, headers });
  if (e instanceof DeskError) return Response.json({ error: e.code }, { status: e.status, headers });
  logError("desk", e);
  return Response.json({ error: "server" }, { status: 500, headers });
}

/** Public: the team's announcements. */
export async function GET(request: Request) {
  await connection();
  try {
    if (!admit("desk-read", clientIp(request))) throw new DeskError("limit", 429);
    return Response.json({ announcements: await announcements() }, { headers });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request) {
  try {
    if (!admit("desk", clientIp(request))) throw new DeskError("limit", 429);
    const body = (await readJson(request, 40_000)) as { op?: unknown; input?: unknown; key?: unknown } | null;
    switch (body?.op) {
      case "send": {
        const parsed = newTicketSchema.safeParse(body.input), key = sendKeySchema.safeParse(body.key);
        if (!parsed.success || !key.success) throw new DeskError("validation", 400);
        const urgent = isUrgent(parsed.data), student = await studentOf(request);
        // A question about health is health data. A report of harassment or danger never waits for a consent.
        if (parsed.data.category === "health" && !(await hasConsent(request, "health", student))) throw new DeskError("consent", 403);
        await limit(request, urgent ? "urgent" : isPartnerRequest(parsed.data.category) ? "partner" : "ordinary", student);
        const { repeated, ...receipt } = await createTicket(parsed.data, student?.id, key.data);
        if (!repeated) void alertTeam("new");
        return Response.json({ receipt }, { headers });
      }
      case "mine": {
        const parsed = receiptsSchema.safeParse(body.input);
        if (!parsed.success) throw new DeskError("validation", 400);
        return Response.json({ tickets: await ticketsFor(parsed.data, (await studentOf(request))?.id) }, { headers });
      }
      case "reply": {
        const parsed = replySchema.safeParse(body.input);
        if (!parsed.success) throw new DeskError("validation", 400);
        const student = await studentOf(request);
        await limit(request, "reply", student);
        const { message, ...proof } = parsed.data;
        await addStudentReply(proof, message, student?.id);
        void alertTeam("reply");
        return Response.json({ ok: true }, { headers });
      }
      default: throw new DeskError("validation", 400);
    }
  } catch (e) {
    return failure(e);
  }
}

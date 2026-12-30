import { connection } from "next/server";
import { z } from "zod";
import { sosSchema } from "@/features/sos/schema";
import { DeskError } from "@/server/desk/store";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { sendKeySchema } from "@/lib/sendKey";
import { admit } from "@/server/intake";
import { logError } from "@/server/log";
import { hasConsent } from "@/server/members/consent";
import { getStudent } from "@/server/members/session";
import { sosService } from "@/server/sos/config";
import { alertStatus, sendAlert } from "@/server/sos/store";
import { takeQuota } from "@/server/storage/quota";

const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });
const proof = z.object({ id: z.uuid(), token: z.string().min(20).max(100) });

/** Whether a team is really on call, and when. */
export async function GET() {
  await connection();
  return Response.json(sosService(), { headers });
}

/** `send` answers with what really happened to the alert; `status` is asked again by the screen while it waits. */
export async function POST(request: Request) {
  const address = clientIp(request);
  try {
    if (!admit("sos", address)) return fail("limit", 429);
    const body = (await readJson(request, 5_000)) as { op?: unknown; input?: unknown; key?: unknown } | null;
    if (body?.op === "status") {
      const p = proof.safeParse(body.input);
      return p.success ? Response.json(await alertStatus(p.data.id, p.data.token), { headers }) : fail("validation", 400);
    }
    if (body?.op !== "send") return fail("validation", 400);
    const service = sosService();
    if (!service.enabled) return fail("off", 503);
    if (!service.open) return fail("closed", 503);
    const parsed = sosSchema.safeParse(body.input);
    if (!parsed.success) return fail("validation", 400);
    const student = await getStudent(request).catch(() => undefined);
    // If counting fails (a full disk), the alert still goes through.
    if (!(await takeQuota("sos", { student: student?.id, address }).catch(() => true))) return fail("limit", 429);
    // Without the consent only the position is left out: an alert is never refused for that.
    const position = parsed.data.position && (await hasConsent(request, "location", student).catch(() => false)) ? parsed.data.position : undefined;
    // An alert is never refused for a bad key: it is then only not protected against a second send.
    const sent = await sendAlert({ ...parsed.data, position }, sendKeySchema.safeParse(body.key).data);
    return Response.json(sent, { status: sent.status === "failed" ? 502 : 200, headers });
  } catch (e) {
    if (e instanceof BodyRefused) return fail("validation", e.status);
    if (e instanceof DeskError) return fail(e.code, e.status);
    logError("sos", e);
    return fail("server", 500);
  }
}

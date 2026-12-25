import { z } from "zod";
import { receiptsSchema } from "@/features/support/schema";
import { logAdmin } from "@/server/desk/auth";
import { removeMember } from "@/server/desk/members";
import { listStoredOffers, unpublishStoredOffer } from "@/server/desk/offers";
import { eraseSender } from "@/server/desk/store";
import { erasePosts, forgetStudent } from "@/server/friends/store";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { logError } from "@/server/log";
import { verifyPassword } from "@/server/members/credentials";
import { releaseTry, takeSendTry, takeTry } from "@/server/members/limits";
import { eraseRafiqi } from "@/server/rafiqi/store";
import { exportFor } from "@/server/student/export";
import { clearStudentCookie, endStudentSession, getStudent, knownDevice } from "@/server/members/session";

const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });

const exportSchema = z.object({ op: z.literal("export"), receipts: receiptsSchema });
const schema = z.object({
  op: z.literal("erase"),
  /** True: the account goes too. False: only what the person sent and published. */
  account: z.boolean(),
  password: z.string().max(400).optional(),
  receipts: receiptsSchema,
  posts: z.array(z.object({ id: z.string().min(1).max(64), token: z.string().min(20).max(100) })).max(50),
});

/**
 * `export` gives back a copy of the same data. `erase` erases what the caller owns, and says so only once it is done. Ownership is proven by the session, or by the secret
 * token given when a request was sent. Something that is not theirs, or already gone, is passed over in silence.
 * Erasing the account asks for the password again: a phone left open must not be enough.
 * The account goes last, so an interrupted erasure can be started again. Backups: docs/retention.md.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!admit("account", ip)) return fail("limit", 429);
  try {
    const input = await readJson(request, 40_000);
    const wanted = exportSchema.safeParse(input);
    if (wanted.success) {
      if (!(await takeSendTry("export", ip))) return fail("limit", 429);
      return Response.json({ data: await exportFor(await getStudent(request), wanted.data.receipts) }, { headers });
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) return fail("validation", 400);
    const { account, password, receipts, posts } = parsed.data;
    if (!(await takeSendTry("erase", ip))) return fail("limit", 429);
    const student = await getStudent(request);
    if (account) {
      if (!student) return fail("unauthorized", 401);
      const device = await knownDevice(request, student);
      if (!(await takeTry(ip, student.matricule, device))) return fail("limit", 429);
      if (!(await verifyPassword(password ?? "", student.passwordHash))) return fail("password", 403);
      await releaseTry(ip, student.matricule, device);
    }

    await erasePosts(posts);
    if (student) {
      await forgetStudent(student.id);
      await eraseRafiqi(student.id);
    }
    const tickets = await eraseSender(receipts, student?.id);
    // An offer made from an erased request would otherwise stay online with its contact.
    for (const offer of await listStoredOffers()) if (tickets.includes(offer.ticketId)) await unpublishStoredOffer(offer.ticketId);
    if (!account || !student) return Response.json({ ok: true }, { headers });

    await endStudentSession(request);
    await removeMember(student.id);
    // The random id only: enough to erase again after a backup is restored.
    await logAdmin(request, ip, { action: "account.erase", target: student.id, outcome: "ok", who: "student" }).catch((e: unknown) => logError("account: erasure not logged", e));
    return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": clearStudentCookie() } });
  } catch (e) {
    if (e instanceof BodyRefused) return fail("validation", e.status);
    logError("account", e);
    return fail("server", 500);
  }
}

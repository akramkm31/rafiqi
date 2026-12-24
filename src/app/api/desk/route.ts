import { connection } from "next/server";
import { clientIp, readJson, TooLarge } from "@/server/http";
import { newTicketSchema, receiptsSchema, replySchema } from "@/features/support/schema";
import { alertTeam } from "@/server/desk/alert";
import { addStudentReply, announcements, createTicket, DeskError, ticketsFor } from "@/server/desk/store";
import { createLimiter } from "@/server/limit";

const headers = { "Cache-Control": "no-store" };

const sends = createLimiter(30, 15 * 60_000);
/** Many students share one campus address, so the limit is per address and generous. */
function limit(request: Request) {
  if (!sends.take(clientIp(request))) throw new DeskError("limit", 429);
}

function failure(e: unknown) {
  if (e instanceof TooLarge) return Response.json({ error: "validation" }, { status: 413, headers });
  if (e instanceof DeskError) return Response.json({ error: e.code }, { status: e.status, headers });
  console.error("desk:", e);
  return Response.json({ error: "server" }, { status: 500, headers });
}

/** Public: the team's announcements. */
export async function GET() {
  await connection();
  try {
    return Response.json({ announcements: await announcements() }, { headers });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await readJson(request, 40_000)) as { op?: unknown; input?: unknown } | null;
    switch (body?.op) {
      case "send": {
        const parsed = newTicketSchema.safeParse(body.input);
        if (!parsed.success) throw new DeskError("validation", 400);
        limit(request);
        const receipt = await createTicket(parsed.data);
        void alertTeam("new");
        return Response.json({ receipt }, { headers });
      }
      case "mine": {
        const parsed = receiptsSchema.safeParse(body.input);
        if (!parsed.success) throw new DeskError("validation", 400);
        return Response.json({ tickets: await ticketsFor(parsed.data) }, { headers });
      }
      case "reply": {
        const parsed = replySchema.safeParse(body.input);
        if (!parsed.success) throw new DeskError("validation", 400);
        limit(request);
        const { message, ...receipt } = parsed.data;
        await addStudentReply(receipt, message);
        void alertTeam("reply");
        return Response.json({ ok: true }, { headers });
      }
      default: throw new DeskError("validation", 400);
    }
  } catch (e) {
    return failure(e);
  }
}

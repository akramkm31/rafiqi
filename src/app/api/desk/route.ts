import { connection } from "next/server";
import { newTicketSchema, receiptsSchema, replySchema } from "@/features/support/schema";
import { alertTeam } from "@/server/desk/alert";
import { addStudentReply, announcements, createTicket, DeskError, ticketsFor } from "@/server/desk/store";

const headers = { "Cache-Control": "no-store" };

const hits = new Map<string, number[]>();
/** Many students share one campus address, so the limit is per address and generous. */
function limit(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 15 * 60_000);
  if (recent.length >= 30) throw new DeskError("limit", 429);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, now]);
}

function failure(e: unknown) {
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
    const raw = await request.text();
    if (raw.length > 40_000) throw new DeskError("validation", 413);
    let body: { op?: unknown; input?: unknown };
    try { body = JSON.parse(raw) as typeof body; } catch { throw new DeskError("validation", 400); }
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

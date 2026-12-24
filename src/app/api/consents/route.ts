import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { consentCookie, parseTold, recordConsents } from "@/server/members/consent";
import { getStudent } from "@/server/members/session";

const headers = { "Cache-Control": "no-store" };

/** The person's answers about each optional use of their data. Refusing or withdrawing works exactly like accepting. */
export async function POST(request: Request) {
  if (!admit("consents", clientIp(request))) return Response.json({ error: "limit" }, { status: 429, headers });
  try {
    const told = parseTold(await readJson(request, 2_000));
    if (!told) return Response.json({ error: "validation" }, { status: 400, headers });
    const student = await getStudent(request);
    if (student) await recordConsents(student, told);
    return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": await consentCookie(told) } });
  } catch (e) {
    if (e instanceof BodyRefused) return Response.json({ error: "validation" }, { status: e.status, headers });
    console.error("consents:", e);
    return Response.json({ error: "server" }, { status: 500, headers });
  }
}

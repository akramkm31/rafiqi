import { normalizeMatricule } from "@/lib/account";
import { listMembers } from "@/server/desk/members";
import { clientIp, readJson } from "@/server/http";
import { createLimiter } from "@/server/limit";
import { clearStudentCookie, endStudentSession, studentCookie } from "@/server/members/session";

const headers = { "Cache-Control": "no-store" };
const perAddress = createLimiter(30, 15 * 60_000);
const perStudent = createLimiter(8, 15 * 60_000);
const perStudentDay = createLimiter(24, 24 * 60 * 60_000);

/** Public: login for students added in the administration. A birth date is guessable, so tries are counted before the check. */
export async function POST(request: Request) {
  const body = (await readJson(request, 2_000).catch(() => null)) as { matricule?: unknown; birthDate?: unknown } | null;
  if (typeof body?.matricule !== "string" || typeof body.birthDate !== "string" || body.matricule.length > 80) return Response.json({ error: "validation" }, { status: 400, headers });
  const matricule = normalizeMatricule(body.matricule);
  const ip = clientIp(request);
  if (!perAddress.take(ip) || !perStudent.take(matricule) || !perStudentDay.take(matricule)) return Response.json({ error: "limit" }, { status: 429, headers });
  try {
    const m = (await listMembers()).find((x) => x.matricule === matricule && x.birthDate === body.birthDate);
    if (!m) return Response.json({ error: "unauthorized" }, { status: 401, headers });
    perAddress.release(ip);
    perStudent.release(matricule);
    perStudentDay.release(matricule);
    return Response.json({ member: { matricule: m.matricule, birthDate: m.birthDate, firstName: m.firstName, lastName: m.lastName } }, { headers: { ...headers, "Set-Cookie": await studentCookie(m) } });
  } catch (e) {
    console.error("members:", e);
    return Response.json({ error: "server" }, { status: 500, headers });
  }
}

/** Sign-out: ends the server session opened above. */
export async function DELETE(request: Request) {
  try {
    await endStudentSession(request);
    return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": clearStudentCookie() } });
  } catch (e) {
    console.error("members:", e);
    return Response.json({ error: "server" }, { status: 500, headers });
  }
}

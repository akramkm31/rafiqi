import { normalizeMatricule } from "@/lib/account";
import { connection } from "next/server";
import { activate, checkActivation, listMembers, ownProfile, type Member } from "@/server/desk/members";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { acceptablePassword, hashPassword, PASSWORD_MAX, verifyPassword } from "@/server/members/credentials";
import { releaseTry, takeTry } from "@/server/members/limits";
import { clearConsentCookie } from "@/server/members/consent";
import { clearStudentCookie, deviceCookie, endStudentSession, getStudent, knownDevice, renewedCookie, studentCookie } from "@/server/members/session";

const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });

/**
 * Public, for students added in the administration.
 * `{ matricule, password }` signs in. `{ matricule, birthDate, code, password }` activates the account (or resets the
 * password) with the one-time code from the administration. Every refusal is the same answer: nothing says which
 * student numbers exist. Tries are counted before anything is checked.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!admit("members", ip)) return fail("limit", 429);
  const read = await readJson(request, 2_000).catch((e: unknown) => e);
  if (read instanceof BodyRefused) return fail("validation", read.status);
  const body = (read instanceof Error ? null : read) as Record<string, unknown> | null;
  const { matricule: raw, password, code, birthDate } = body ?? {};
  if (typeof raw !== "string" || !raw.trim() || raw.length > 80 || typeof password !== "string" || !password || password.length > PASSWORD_MAX) return fail("validation", 400);
  const activating = code !== undefined;
  if (activating && (typeof code !== "string" || code.length > 40 || typeof birthDate !== "string")) return fail("validation", 400);
  const matricule = normalizeMatricule(raw);
  // Said before any lookup: it depends only on what was typed.
  if (activating && !acceptablePassword(password, matricule, birthDate as string)) return fail("password", 400);
  try {
    const found = (await listMembers()).find((x) => x.matricule === matricule);
    const device = await knownDevice(request, found);
    if (!(await takeTry(ip, matricule, device))) return fail("limit", 429);
    let m: Member | undefined;
    if (activating) {
      const checked = await checkActivation(matricule, birthDate as string, code as string);
      if (checked) m = await activate(checked, await hashPassword(password));
    } else if (await verifyPassword(password, found?.passwordHash)) m = found;
    if (!m) return fail("unauthorized", 401);
    await releaseTry(ip, matricule, device);
    const response = Response.json({ member: ownProfile(m) }, { headers });
    response.headers.append("Set-Cookie", await studentCookie(m));
    if (!device) response.headers.append("Set-Cookie", await deviceCookie(m));
    return response;
  } catch (e) {
    console.error("members:", e);
    return fail("server", 500);
  }
}

/** Who is signed in, from the session only. The one place a "verified" status is ever read from. */
export async function GET(request: Request) {
  await connection();
  if (!admit("members-read", clientIp(request))) return fail("limit", 429);
  try {
    const m = await getStudent(request);
    if (!m) return fail("unauthorized", 401);
    const renewed = await renewedCookie(request, m);
    return Response.json({ member: ownProfile(m) }, { headers: renewed ? { ...headers, "Set-Cookie": renewed } : headers });
  } catch (e) {
    console.error("members:", e);
    return fail("server", 500);
  }
}

/** Sign-out: ends the server session opened above. */
export async function DELETE(request: Request) {
  try {
    await endStudentSession(request);
    const response = Response.json({ ok: true }, { headers });
    response.headers.append("Set-Cookie", clearStudentCookie());
    response.headers.append("Set-Cookie", clearConsentCookie()); // the next student on this device answers for themselves
    return response;
  } catch (e) {
    console.error("members:", e);
    return fail("server", 500);
  }
}

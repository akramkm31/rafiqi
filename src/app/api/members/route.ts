import { normalizeMatricule } from "@/lib/account";
import { listMembers } from "@/server/desk/members";
import { clientIp, readJson } from "@/server/http";

const headers = { "Cache-Control": "no-store" };
const fails = new Map<string, number[]>();
const WINDOW = 15 * 60_000;
const recent = (key: string, now: number) => (fails.get(key) ?? []).filter((t) => now - t < WINDOW);

/** Public: login for students added in the administration. A birth date is guessable, so failures are limited per address and per student number. */
export async function POST(request: Request) {
  const body = (await readJson(request, 2_000).catch(() => null)) as { matricule?: unknown; birthDate?: unknown } | null;
  if (typeof body?.matricule !== "string" || typeof body.birthDate !== "string" || body.matricule.length > 80) return Response.json({ error: "validation" }, { status: 400, headers });
  const matricule = normalizeMatricule(body.matricule);
  const now = Date.now();
  const ip = `ip:${clientIp(request)}`;
  const who = `m:${matricule}`;
  if (recent(ip, now).length >= 30 || recent(who, now).length >= 8) return Response.json({ error: "limit" }, { status: 429, headers });
  try {
    const m = (await listMembers()).find((x) => x.matricule === matricule && x.birthDate === body.birthDate);
    if (!m) {
      if (fails.size > 10_000) fails.clear();
      for (const k of [ip, who]) fails.set(k, [...recent(k, now), now]);
      return Response.json({ error: "unauthorized" }, { status: 401, headers });
    }
    return Response.json({ member: { matricule: m.matricule, birthDate: m.birthDate, firstName: m.firstName, lastName: m.lastName } }, { headers });
  } catch (e) {
    console.error("members:", e);
    return Response.json({ error: "server" }, { status: 500, headers });
  }
}

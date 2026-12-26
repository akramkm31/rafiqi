import "server-only";
import { StudentError } from "@/features/student/rules";
import { isGranted, type Purpose } from "@/lib/consents";
import { SITE_URL } from "@/lib/site";
import { pseudonym } from "@/server/crypto/vault";
import { listMembers, type Member } from "@/server/desk/members";
import { BodyRefused, clientIp } from "@/server/http";
import { admit } from "@/server/intake";
import { logError } from "@/server/log";
import { getStudent } from "@/server/members/session";
import { hasStore, store } from "./store";

/** The one door of /api/rafiqi. Every route calls `enter` first and gets the student from it, never from the request. */
export class Denied extends Error {
  constructor(public code: "closed" | "limit" | "origin" | "unauthorized" | "unverified" | "consent" | "validation" | "unknown", public status: number) { super(code); }
}

const headers = { "Cache-Control": "no-store" };
export const reply = (body: object, status = 200) => Response.json(body, { status, headers });

/** Off until RAFIQI_AGENT is "1" and there is a database. */
export const isOpen = () => process.env.RAFIQI_AGENT === "1" && hasStore();

/**
 * A change must come from a page of this site. The cookie is SameSite=Strict, but another site under the same domain
 * counts as the same "site" for it. Browsers set both headers themselves; a page cannot.
 */
export function fromOurPage(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const host = new URL(origin).host;
    return host === new URL(SITE_URL).host || host === request.headers.get("host");
  } catch { return false; }
}

const HOUR = 3_600_000;
/** Per student and per hour, in the database: the same count for every server process. */
const LIMITS = { state: 600, conversations: 120, guides: 120 } as const;

export async function countHourly(name: string, student: Member, max: number, now = Date.now()) {
  const hour = Math.floor(now / HOUR);
  if (!(await store().hit(`rafiqi:${name}:${pseudonym(student.id)}:${hour}`, max, new Date((hour + 1) * HOUR)))) throw new Denied("limit", 429);
}

export async function enter(request: Request, limit: keyof typeof LIMITS | { name: string; max: number }): Promise<Member> {
  if (!isOpen()) throw new Denied("closed", 404);
  if (!admit("rafiqi", clientIp(request))) throw new Denied("limit", 429);
  if (request.method !== "GET" && (!fromOurPage(request) || !/^application\/json\b/i.test(request.headers.get("content-type") ?? ""))) throw new Denied("origin", 403);
  const student = await getStudent(request);
  if (!student) throw new Denied("unauthorized", 401);
  // Rule R01: only a student whose card a person of the team has checked.
  if (!student.verifiedAt) throw new Denied("unverified", 403);
  await (typeof limit === "string" ? countHourly(limit, student, LIMITS[limit]) : countHourly(limit.name, student, limit.max));
  return student;
}

type RafiqiPurpose = Extract<Purpose, `rafiqi_${string}`>;
/** Only the answer on the student's record counts here, not the one of the device: it follows the person. */
export const agreed = (student: Pick<Member, "consents">, purpose: RafiqiPurpose) => isGranted(student.consents, purpose);

/** The record as it is now, not as it was when the request came in. */
export const stillAgrees = async (id: string, purpose: RafiqiPurpose) => {
  const now = (await listMembers()).find((m) => m.id === id);
  return !!now && agreed(now, purpose);
};

export function failure(e: unknown) {
  if (e instanceof Denied) return reply({ error: e.code }, e.status);
  if (e instanceof BodyRefused) return reply({ error: "validation" }, e.status);
  if (e instanceof StudentError) return reply({ error: e.code }, 409);
  logError("rafiqi", e);
  return reply({ error: "server" }, 500);
}

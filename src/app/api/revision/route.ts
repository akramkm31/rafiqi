import { z } from "zod";
import { STOPS } from "@/features/rafiqi/safety";
import { SITE_URL } from "@/lib/site";
import { Refused, refusedResponse, withBudget } from "@/server/assistant/budget";
import { takeClientQuota } from "@/server/assistant/rateLimit";
import { BodyRefused, clientIp, readJson } from "@/server/http";
import { admit } from "@/server/intake";
import { hasConsent } from "@/server/members/consent";
import { getStudent } from "@/server/members/session";
import { claimsHelp, judge } from "@/server/rafiqi/safety";
import { provider } from "@/server/revision/ia";
import { takeStudentAnswer } from "@/server/revision/quota";

const schema = z.strictObject({
  notion: z.string().trim().min(2).max(80),
  action: z.enum(["explain", "simpler", "example", "translate"]),
  lang: z.enum(["fr", "ar", "en"]),
  /** What the student answered when asked what the message is about (see server/rafiqi/safety.ts). */
  about: z.enum(["practical", "happened", "health"]).optional(),
  /** True after a stop, until the student chooses something else. Kept by the page, never here. */
  guarded: z.boolean().optional(),
});
const MAX_ANSWER = 6_000;

const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const isOpen = () => process.env.REVISION_AI === "1" && !!process.env.DATABASE_URL && !!provider();

/** The cookie is SameSite=Strict, but a sibling domain counts as the same "site": the request must come from our page. */
function fromOurPage(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  try {
    const host = new URL(request.headers.get("origin") ?? "").host;
    return host === new URL(SITE_URL).host || host === request.headers.get("host");
  } catch { return false; }
}

const age = (birthDate: string, now = new Date()) => {
  const b = new Date(`${birthDate}T00:00:00Z`);
  const had = now.getUTCMonth() > b.getUTCMonth() || (now.getUTCMonth() === b.getUTCMonth() && now.getUTCDate() >= b.getUTCDate());
  return now.getUTCFullYear() - b.getUTCFullYear() - (had ? 0 : 1);
};

/**
 * One explanation. Order: our own page, safety filter, student, consent, limits, budget, one call, check of the answer.
 * The message is never written or logged.
 */
export async function POST(request: Request) {
  if (!isOpen()) return reply({ error: "closed" }, 404);
  if (!admit("revision", clientIp(request))) return reply({ error: "rate_limited" }, 429);
  if (!fromOurPage(request) || !/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return reply({ error: "origin" }, 403);
  try {
    const body = schema.safeParse(await readJson(request, 2_000));
    if (!body.success) return reply({ error: "validation" }, 400);
    const { notion, action, lang, about, guarded } = body.data;

    // Before the session and every limit: nothing may stand between a person at risk and the emergency numbers.
    const verdict = judge({ text: notion, about, guarded });
    if (verdict !== "clear") return reply({ stop: STOPS[verdict], guarded: verdict !== "unsure" || !!guarded });

    const student = await getStudent(request);
    if (!student) return reply({ error: "unauthorized" }, 401);
    if (!student.verifiedAt) return reply({ error: "unverified" }, 403);
    // The providers' terms ask for adults. An unreadable date counts as not adult.
    if (!(age(student.birthDate) >= 18)) return reply({ error: "adults_only" }, 403);
    if (!(await hasConsent(request, "revision_ai", student))) return reply({ error: "consent" }, 403);
    if (!(await takeClientQuota("revision", request)) || !(await takeStudentAnswer(student.id))) return reply({ error: "rate_limited" }, 429);

    const ai = provider()!;
    const answer = await withBudget({ kind: "revision", ...ai.call }, (report) => ai.ask({ notion, action, lang }, report));
    // Shown as plain text. A sentence saying help was told or is coming is always false here.
    if (!answer.trim() || claimsHelp(answer)) return reply({ error: "unavailable" }, 502);
    return reply({ answer: answer.slice(0, MAX_ANSWER), source: "general" });
  } catch (e) {
    if (e instanceof Refused) return refusedResponse(e);
    if (e instanceof BodyRefused) return reply({ error: "validation" }, e.status);
    console.error("revision: request failed:", e instanceof Error ? e.name : "error");
    return reply({ error: "unavailable" }, 503);
  }
}

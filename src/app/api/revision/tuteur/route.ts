import { z } from "zod";
import { STOPS } from "@/features/rafiqi/safety";
import { APPROACHES } from "@/features/revision/tutor";
import { BodyRefused, readJson } from "@/server/http";
import { check, claimsHelp } from "@/server/rafiqi/safety";
import { DEFAULT_MODEL } from "@/server/revision/gemini";
import * as real from "@/server/revision/tutor";
import * as fake from "@/server/revision/tutor-fake";

const { MAX_DOCS_BYTES } = real;

/**
 * The revision tutor on a developer's computer, with no account and no database: `npm run dev` only, with
 * REVISION_ESSAI="1" and a Gemini key, like /api/revision/essai, or AI_PROVIDER="fake" to try the screens with no AI.
 * Answers 404 in every built app, whatever the settings.
 */
const text = (max: number) => z.string().trim().min(1).max(max);
const lang = z.enum(["ar", "fr", "en"]);
const notion = z.strictObject({ module: text(80), name: text(120), keyPoints: z.string().trim().max(1_500), exercise: z.string().trim().max(600).optional() });
const gaps = z.array(text(200)).max(5);

const schema = z.discriminatedUnion("mode", [
  z.strictObject({
    mode: z.literal("analyse"), teach: lang,
    // PDF only ("JVBER" is how "%PDF" reads in base64), 6 MB together.
    docs: z.array(z.strictObject({ kind: z.enum(["course", "td", "td_solution", "other"]), data: z.string().startsWith("JVBER").max(MAX_DOCS_BYTES) })).min(1).max(8)
      .refine((docs) => docs.reduce((n, d) => n + d.data.length, 0) <= MAX_DOCS_BYTES),
  }),
  z.strictObject({
    mode: z.literal("teach"), teach: lang, notion, approach: z.enum(APPROACHES), gaps, first: z.boolean(),
    history: z.array(z.strictObject({ role: z.enum(["student", "tutor"]), text: text(4_000) })).max(12),
    question: text(1_000).optional(),
  }),
  z.strictObject({
    mode: z.literal("quiz"), teach: lang, notion, gaps, count: z.number().int().min(3).max(5),
    exerciseTypes: z.array(text(120)).max(8), previous: z.array(text(600)).max(12),
  }),
  z.strictObject({
    mode: z.literal("grade"), teach: lang, notion,
    items: z.array(z.strictObject({ q: text(600), expected: text(800), answer: z.string().trim().max(2_000), correct: z.boolean().optional() })).min(1).max(5),
  }),
]);
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** This computer only: not the dev server seen from another device on the network. */
const local = (request: Request) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.headers.get("host") ?? "");
const isFake = () => process.env.AI_PROVIDER === "fake";
const key = () => (isFake() ? "fake" : process.env.GEMINI_API_KEY?.trim());
const isOpen = (request: Request) => process.env.NODE_ENV === "development" && process.env.REVISION_ESSAI === "1" && local(request) && !!key();

/** Only what is recognised as serious stops here, as in the revision chat: "unsure" goes through. */
function serious(words: string[]) {
  for (const w of words) {
    const verdict = check(w);
    if (verdict !== "clear" && verdict !== "unsure") return STOPS[verdict];
  }
}

export async function GET(request: Request) {
  return isOpen(request) ? reply({ open: true }) : reply({ error: "closed" }, 404);
}

export async function POST(request: Request) {
  if (!isOpen(request)) return reply({ error: "closed" }, 404);
  if (request.headers.get("sec-fetch-site") !== "same-origin") return reply({ error: "origin" }, 403);
  try {
    const parsed = schema.safeParse(await readJson(request, MAX_DOCS_BYTES + 1_000_000));
    if (!parsed.success) return reply({ error: "validation" }, 400);
    const body = parsed.data;
    const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    const { analyse, teach, quiz, grade } = isFake() ? fake : real;

    if (body.mode === "analyse") return reply({ analysis: await analyse(key()!, model, body.docs, body.teach) });

    const said = body.mode === "teach" ? [...(body.question ? [body.question] : []), ...body.history.filter((t) => t.role === "student").map((t) => t.text)]
      : body.mode === "grade" ? body.items.map((i) => i.answer).filter(Boolean) : [];
    const stop = serious(said);
    if (stop) return reply({ stop });

    if (body.mode === "teach") {
      const answer = await teach(key()!, model, body);
      if (claimsHelp(answer)) return reply({ error: "unavailable" }, 502);
      return reply({ answer: answer.slice(0, 6_000) });
    }
    if (body.mode === "quiz") return reply({ questions: await quiz(key()!, model, body) });
    return reply({ results: await grade(key()!, model, body) });
  } catch (e) {
    if (e instanceof BodyRefused) return reply({ error: "validation" }, e.status);
    const message = e instanceof Error ? e.message : "";
    console.error("revision tuteur: failed:", message.slice(0, 200) || "error");
    return reply({ error: /^Gemini (429|503)/.test(message) ? "busy" : "unavailable" }, 502);
  }
}

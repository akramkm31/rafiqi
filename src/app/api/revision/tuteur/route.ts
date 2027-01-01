import { z } from "zod";
import { STOPS } from "@/features/rafiqi/safety";
import { SPOKEN } from "@/features/revision/darja";
import { APPROACHES } from "@/features/revision/tutor";
import { Refused, withBudget, type Usage } from "@/server/assistant/budget";
import { BodyRefused, clientIp, fromOurPage, readJson } from "@/server/http";
import { admit, createGate } from "@/server/intake";
import { claimsHelp } from "@/server/rafiqi/safety";
import { codeFrom, isOnline, takeCall } from "@/server/revision/access";
import { courseStop, PERSON, SOMEONE } from "@/server/revision/course-safety";
import { DEFAULT_MODEL } from "@/server/revision/gemini";
import { timetable } from "@/server/revision/timetable";
import * as real from "@/server/revision/tutor";
import * as fake from "@/server/revision/tutor-fake";

const { MAX_DOCS_BYTES } = real;

/**
 * The revision tutor. Two ways in, 404 otherwise:
 * - on a developer's computer, with no account and no database: `npm run dev` only, with REVISION_ESSAI="1" and a Gemini
 *   key, like /api/revision/essai, or AI_PROVIDER="fake" to try the screens with no AI;
 * - online, for a student who entered with an access code (server/revision/access.ts): each call is counted for the code
 *   and paid from the budget of "revision". Nothing said is written or logged.
 */
const text = (max: number) => z.string().trim().min(1).max(max);
const lang = z.enum(["ar", "fr", "en"]), spoken = z.enum(SPOKEN);
const notion = z.strictObject({ module: text(80), name: text(120), keyPoints: z.string().trim().max(1_500), exercise: z.string().trim().max(600).optional() });
const gaps = z.array(text(200)).max(5);
/** The questions answered wrong: explained again, then asked about in another way. */
const missed = z.array(z.strictObject({ q: text(600), right: text(800), given: z.string().trim().max(400), gap: text(200) })).min(1).max(5).optional();
const history = z.array(z.strictObject({ role: z.enum(["student", "tutor"]), text: text(6_000) })).max(12);

/** How each kind of file starts, read in base64: the type said by the browser is not enough. */
const file = <T extends string>(type: T, start: string) => z.strictObject({ type: z.literal(type), data: z.string().startsWith(start).max(MAX_DOCS_BYTES) });

const doc = <T extends string>(type: T, start: string) => file(type, start).extend({ kind: z.enum(["course", "td", "td_solution", "other"]) });

const schema = z.discriminatedUnion("mode", [
  z.strictObject({
    mode: z.literal("timetable"), teach: lang, hint: text(80).optional(),
    file: z.discriminatedUnion("type", [file("application/pdf", "JVBER"), file("image/jpeg", "/9j/"), file("image/png", "iVBORw0KGgo")]),
  }),
  z.strictObject({
    mode: z.literal("analyse"), teach: lang,
    docs: z.array(z.discriminatedUnion("type", [doc("application/pdf", "JVBER"), doc("image/jpeg", "/9j/"), doc("image/png", "iVBORw0KGgo")])).min(1).max(200)
      .refine((docs) => docs.reduce((n, d) => n + d.data.length, 0) <= MAX_DOCS_BYTES),
    /** Notions the student already works on, to be named the same way again. */
    known: z.array(text(120)).max(300).optional(),
  }),
  z.strictObject({
    mode: z.literal("teach"), teach: spoken, notion, approach: z.enum(APPROACHES), gaps, missed, first: z.boolean(), history }),
  z.strictObject({
    mode: z.literal("chat"), teach: spoken, notion: notion.optional(), module: text(80).optional(), approach: z.enum(APPROACHES), gaps, history,
    question: text(2_000), notions: z.array(text(120)).max(300), pending: text(600).optional(), mastered: z.boolean(),
  }),
  z.strictObject({
    mode: z.literal("summary"), teach: spoken, module: text(80), hard: z.array(text(120)).max(12),
    notions: z.array(z.strictObject({ name: text(120), keyPoints: z.string().trim().max(1_500) })).min(1).max(12),
  }),
  z.strictObject({
    mode: z.literal("quiz"), teach: spoken, notion, gaps, missed, count: z.number().int().min(1).max(5),
    exerciseTypes: z.array(text(120)).max(8), previous: z.array(text(600)).max(12),
    /** A recall check of a notion mastered days ago. */
    recall: z.boolean().optional(),
  }),
  z.strictObject({
    mode: z.literal("grade"), teach: spoken, notion,
    items: z.array(z.strictObject({ q: text(600), expected: text(800), answer: z.string().trim().max(2_000), correct: z.boolean().optional() })).min(1).max(5),
    /** The student thinks an answer was wrongly marked: it is checked again. */
    contest: z.boolean().optional(),
  }),
]);
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The student used up the calls of their code for today. */
class Limit extends Error {}

/** This computer only: not the dev server seen from another device on the network. */
const local = (request: Request) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.headers.get("host") ?? "");
const isFake = () => process.env.AI_PROVIDER === "fake";
const key = () => (isFake() ? "fake" : process.env.GEMINI_API_KEY?.trim());
const isLocal = (request: Request) => process.env.NODE_ENV === "development" && process.env.REVISION_ESSAI === "1" && local(request) && !!key();

/** Files on a slow phone connection. Few at once: each is held in memory while it arrives and is read. */
const UPLOAD_MS = 180_000, SMALL = 200_000;
const uploads = createGate(3, 1);

/** Only what is recognised as serious stops here, course words aside (server/revision/course-safety.ts). */
function serious(said: { text: string; about: string }[], alone: boolean) {
  for (const { text, about } of said) {
    const kind = courseStop(text, about);
    if (kind) return alone ? SOMEONE : STOPS[kind];
  }
}

export async function GET(request: Request) {
  if (isOnline()) return codeFrom(request) ? reply({ open: true }) : reply({ error: "access" }, 401);
  return isLocal(request) ? reply({ open: true }) : reply({ error: "closed" }, 404);
}

export async function POST(request: Request) {
  const online = isOnline();
  if (!online && !isLocal(request)) return reply({ error: "closed" }, 404);
  if (online && !admit("revision-tuteur", clientIp(request))) return reply({ error: "busy" }, 429);
  if (!fromOurPage(request)) return reply({ error: "origin" }, 403);
  const code = online ? codeFrom(request) : undefined;
  if (online && !code) return reply({ error: "access" }, 401);
  // A length that is not given counts as large.
  const large = !(Number(request.headers.get("content-length") ?? NaN) <= SMALL);
  const free = online && large ? uploads(String(code)) : () => {};
  if (!free) return reply({ error: "busy" }, 429);
  try {
    const parsed = schema.safeParse(await readJson(request, large ? MAX_DOCS_BYTES + 1_000_000 : SMALL, large ? UPLOAD_MS : undefined));
    if (!parsed.success) return reply({ error: "validation" }, 400);
    const body = parsed.data;
    const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    const { analyse, teach, chat, summary, quiz, grade } = isFake() ? fake : real;

    /** One call to the AI, inside the limits of the code and the budget. `bytes`: what is sent, files included. */
    const spend = async <T>(bytes: number, maxTokens: number, timeoutMs: number, run: (report?: (u: Usage) => void) => Promise<T>): Promise<T> => {
      if (!code) return run();
      if (!(await takeCall(code, body.mode === "analyse" || body.mode === "timetable"))) throw new Limit();
      // Counted on the high side: a page of a PDF is a few hundred tokens and at least as many bytes; the model takes no more than a million.
      const inputTokens = Math.min(1_000_000, 4_000 + bytes);
      if (!process.env.DATABASE_URL) return run(); // development only: isOnline asks for it in a built app
      // Only an answer is billed, and the first one ends the tries of `ask`.
      return withBudget({ kind: "revision", model: isFake() ? "fake" : model, inputTokens, maxTokens, timeoutMs, attempts: 1 }, run);
    };

    if (body.mode === "timetable") return reply({ exams: await spend(body.file.data.length, 6_000, 200_000, (report) => (isFake() ? fake.timetable() : timetable(key()!, model, body.file, body.hint, report))) });

    if (body.mode === "analyse") return reply({ analysis: await spend(body.docs.reduce((n, d) => n + d.data.length, 0), 16_000, 290_000, (report) => analyse(key()!, model, body.docs, body.teach, body.known, report)) });
    const bytes = JSON.stringify(body).length;

    // Only what was drawn from the course: nothing the student said.
    if (body.mode === "summary") {
      const answer = await spend(bytes, 6_000, 195_000, (report) => summary(key()!, model, body, report));
      return claimsHelp(answer) ? reply({ error: "unavailable" }, 502) : reply({ answer: answer.slice(0, 12_000) });
    }

    const about = body.notion;
    const material = about ? `${about.module} ${about.name} ${about.keyPoints} ${about.exercise ?? ""}${body.mode === "chat" ? ` ${body.pending ?? ""}` : ""}` : "";
    const said = body.mode === "teach" || body.mode === "chat" ? [...(body.mode === "chat" ? [body.question] : []), ...body.history.filter((t) => t.role === "student").map((t) => t.text)].map((text) => ({ text, about: material }))
      : body.mode === "grade" ? body.items.filter((i) => i.answer).map((i) => ({ text: i.answer, about: `${material} ${i.q} ${i.expected}` })) : [];
    const stop = serious(said, online);
    if (stop) return reply({ stop });

    if (body.mode === "chat") {
      const { action, message, notion } = await spend(bytes, 4_000, 135_000, (report) => chat(key()!, model, body, report));
      if (message.includes(PERSON)) return reply({ stop: SOMEONE });
      if (claimsHelp(message)) return reply({ error: "unavailable" }, 502);
      return reply({ action, answer: message.slice(0, 6_000), notion: notion.slice(0, 120) });
    }
    if (body.mode === "teach") {
      const answer = await spend(bytes, 4_000, 135_000, (report) => teach(key()!, model, body, report));
      // What the word lists missed and the model saw.
      if (answer.includes(PERSON)) return reply({ stop: SOMEONE });
      if (claimsHelp(answer)) return reply({ error: "unavailable" }, 502);
      return reply({ answer: answer.slice(0, 6_000) });
    }
    if (body.mode === "quiz") return reply({ questions: await spend(2 * bytes + 8_000, 16_000, 270_000, (report) => quiz(key()!, model, body, report)) });
    return reply({ results: await spend(bytes, 4_000, 135_000, (report) => grade(key()!, model, body, report)) });
  } catch (e) {
    if (e instanceof BodyRefused) return reply({ error: "validation" }, e.status);
    if (e instanceof Limit) return reply({ error: "limit" }, 429);
    if (e instanceof Refused) return reply({ error: e.reason === "busy" ? "busy" : "budget" }, e.reason === "busy" ? 429 : 503);
    const message = e instanceof Error ? e.message : "";
    console.error("revision tuteur: failed:", message.slice(0, 200) || "error");
    return reply({ error: /^Gemini (429|503)/.test(message) ? "busy" : "unavailable" }, 502);
  } finally {
    free();
  }
}

import { z } from "zod";
import { STOPS } from "@/features/rafiqi/safety";
import { BodyRefused, readJson } from "@/server/http";
import { check, claimsHelp } from "@/server/rafiqi/safety";
import { outline, reply as coach, transcribe } from "@/server/revision/chat";
import { DEFAULT_MODEL, DEFAULT_VOICE_MODEL, voice } from "@/server/revision/gemini";

/**
 * The revision chat on a developer's computer, with no account and no database: `npm run dev` only, with
 * REVISION_ESSAI="1" and a Gemini key. Answers 404 in every built app, whatever the settings.
 */
const MB = 1_000_000;
const schema = z.strictObject({
  mode: z.enum(["notions", "chat", "voice", "speak"]),
  /** The language the professor teaches in. */
  teach: z.enum(["ar", "fr", "en"]).optional(),
  /** One of the professor's messages, to be read aloud. */
  text: z.string().trim().min(1).max(6_000).optional(),
  /** A spoken answer: WAV ("UklGR" is how "RIFF" reads in base64), about one minute at most. */
  audio: z.string().startsWith("UklGR").max(3 * MB).optional(),
  lang: z.enum(["fr", "ar", "en"]),
  /** The module name the student confirmed. */
  module: z.string().trim().min(1).max(60).optional(),
  // PDF only ("JVBER" is how "%PDF" reads in base64), 6 MB together.
  docs: z.array(z.strictObject({ kind: z.enum(["course", "td"]), data: z.string().startsWith("JVBER").max(8 * MB) })).max(5)
    .refine((docs) => docs.reduce((n, d) => n + d.data.length, 0) <= 8 * MB),
  messages: z.array(z.strictObject({ role: z.enum(["student", "coach"]), text: z.string().trim().min(1).max(6_000) })).max(30).optional(),
});
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** This computer only: not the dev server seen from another device on the network. */
const local = (request: Request) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.headers.get("host") ?? "");
const key = () => process.env.GEMINI_API_KEY?.trim();
const isOpen = (request: Request) => process.env.NODE_ENV === "development" && process.env.REVISION_ESSAI === "1" && local(request) && !!key();

/**
 * Only what is recognised as serious stops here. Unlike Rafiqi, an "unsure" message goes through: a chat about courses
 * would otherwise stop at almost every line. The filter then misses some serious messages, which is why this route is
 * closed to students.
 */
function serious(text: string) {
  const verdict = check(text);
  return verdict === "clear" || verdict === "unsure" ? undefined : STOPS[verdict];
}

export async function GET(request: Request) {
  return isOpen(request) ? reply({ open: true }) : reply({ error: "closed" }, 404);
}

export async function POST(request: Request) {
  if (!isOpen(request)) return reply({ error: "closed" }, 404);
  if (request.headers.get("sec-fetch-site") !== "same-origin") return reply({ error: "origin" }, 403);
  try {
    const body = schema.safeParse(await readJson(request, 9 * MB));
    if (!body.success) return reply({ error: "validation" }, 400);
    const { mode, lang, module, docs, messages = [], audio, teach, text } = body.data;
    const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    // The words come back to the student; the filter reads them when they are sent, like typed ones.
    if (mode === "voice") return audio ? reply({ heard: await transcribe(key()!, model, audio, lang) }) : reply({ error: "validation" }, 400);
    if (mode === "speak") return text ? reply({ sound: await voice(key()!, process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_VOICE_MODEL, text) }) : reply({ error: "validation" }, 400);
    if (!docs.length) return reply({ error: "validation" }, 400);
    if (mode === "notions") return reply(await outline(key()!, model, docs, lang));
    if (messages.at(-1)?.role !== "student") return reply({ error: "validation" }, 400);
    for (const m of messages) {
      const stop = m.role === "student" && serious(m.text);
      if (stop) return reply({ stop });
    }
    const answer = await coach(key()!, model, docs, messages, lang, module, teach);
    if (claimsHelp(answer)) return reply({ error: "unavailable" }, 502);
    return reply({ answer: answer.slice(0, 6_000) });
  } catch (e) {
    if (e instanceof BodyRefused) return reply({ error: "validation" }, e.status);
    const message = e instanceof Error ? e.message : "";
    console.error("revision essai: failed:", message.slice(0, 200) || "error");
    return reply({ error: /^Gemini (429|503)/.test(message) ? "busy" : "unavailable" }, 502);
  }
}

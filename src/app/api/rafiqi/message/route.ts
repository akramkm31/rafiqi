import { z } from "zod";
import { STOPS } from "@/features/rafiqi/safety";
import { limits } from "@/server/assistant/config";
import { readJson } from "@/server/http";
import { Denied, enter, failure, reply } from "@/server/rafiqi/gateway";
import { check, judge, MAX_CHARS } from "@/server/rafiqi/safety";

const schema = z.strictObject({
  text: z.string().trim().min(1).max(MAX_CHARS),
  /** What the student answered when Rafiqi asked what the message is about. */
  about: z.enum(["practical", "happened", "health"]).optional(),
  /** True after a stop, until the student chooses to talk about something else. Kept by the page: writing it here would record that something serious was said. */
  guarded: z.boolean().optional(),
});
const read = async (request: Request) => schema.safeParse(await readJson(request, 8_000));

/**
 * A message to Rafiqi. Nothing is stored, logged or sent to an AI before `judge` says "clear", and a stop leaves no
 * trace of its own. What comes after "clear" (context, tools, answer) does not exist yet: 503.
 */
export async function POST(request: Request) {
  try {
    try {
      await enter(request, { name: "message", max: limits().hourly.agent.student });
    } catch (e) {
      // A limit must never hide the emergency numbers.
      if (e instanceof Denied && e.code === "limit") {
        const late = await read(request).catch(() => undefined);
        if (late?.success && check(late.data.text) === "danger") return reply({ stop: STOPS.danger, guarded: true });
      }
      throw e;
    }
    const body = await read(request);
    if (!body.success) throw new Denied("validation", 400);
    const verdict = judge(body.data);
    // An open question is not a stop: the student has not been told that something is serious.
    if (verdict !== "clear") return reply({ stop: STOPS[verdict], guarded: verdict !== "unsure" || !!body.data.guarded });
    return reply({ error: "not_ready" }, 503);
  } catch (e) { return failure(e); }
}

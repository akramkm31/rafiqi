import { limits } from "@/server/assistant/config";
import { enter, failure, reply } from "@/server/rafiqi/gateway";

/**
 * A message to Rafiqi. The door is complete (session, checked card, origin, hourly limit), what is behind it is not:
 * nothing is read from the body, stored or sent to an AI until the safety filter exists.
 */
export async function POST(request: Request) {
  try {
    await enter(request, { name: "message", max: limits().hourly.agent.student });
    return reply({ error: "not_ready" }, 503);
  } catch (e) { return failure(e); }
}

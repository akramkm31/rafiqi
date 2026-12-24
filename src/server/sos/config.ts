import "server-only";
import { z } from "zod";
import type { SosService } from "@/features/sos/schema";

/**
 * The SOS service exists only when someone has organised it: RAFIQI_SOS holds the on-call days (0 = Sunday), hours
 * (Algiers time) and the two Telegram chats, for example
 *   {"days":[0,1,2,3,4],"from":"08:00","to":"20:00","chat":"-100…","escalation":"-100…"}
 * Without it, or with a mistake in it, the service is off and the app says so. docs/sos.md has the procedure.
 */
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/);
const schema = z.object({
  days: z.array(z.number().int().min(0).max(6)).min(1), from: time, to: time,
  chat: z.string().min(2), escalation: z.string().min(2),
}).refine((c) => c.from < c.to && c.chat !== c.escalation);
export type SosConfig = z.infer<typeof schema>;

export function sosConfig(): SosConfig | undefined {
  const raw = process.env.RAFIQI_SOS;
  if (!raw || !process.env.TEAM_ALERT_TELEGRAM_TOKEN) return undefined;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    console.error("sos: RAFIQI_SOS is not valid, the service stays off");
    return undefined;
  }
}

const OFF: SosService = { enabled: false, open: false, days: [], from: "", to: "" };
export function sosService(now = new Date()): SosService {
  const c = sosConfig();
  if (!c) return OFF;
  // Algeria is UTC+1 all year.
  const local = new Date(now.getTime() + 3_600_000);
  const clock = local.toISOString().slice(11, 16);
  return { enabled: true, open: c.days.includes(local.getUTCDay()) && clock >= c.from && clock < c.to, days: c.days, from: c.from, to: c.to };
}

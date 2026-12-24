import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import type { sosSchema, SosStatus, SosView } from "@/features/sos/schema";
import { telegram } from "@/server/desk/alert";
import { DeskError } from "@/server/desk/store";
import { createStore } from "@/server/storage/store";
import { sosConfig } from "./config";

/**
 * SOS alerts. A status is only ever what really happened: "transmitted" once Telegram accepted the message,
 * "acknowledged" once a person of the team pressed the button in the administration. Stored encrypted.
 */
interface Alert {
  id: string; tokenHash: string; createdAt: string; phone: string; message?: string; position?: { lat: number; lon: number }; lang: "fr" | "ar" | "en";
  transmittedAt?: string; escalatedAt?: string; acknowledgedAt?: string; acknowledgedBy?: string; closedAt?: string;
}
export type AdminAlert = Omit<Alert, "tokenHash"> & { tokenHash?: undefined; status: SosStatus };

const store = createStore<{ alerts: Alert[] }>({ name: "sos", lists: ["alerts"], lock: "sos-lock" });

const MINUTE = 60_000, DAY = 1_440 * MINUTE;
/** Nobody answered: the second chat is told after 3 minutes, the student after 10. */
export const ESCALATE_AFTER = 3 * MINUTE, UNANSWERED_AFTER = 10 * MINUTE;
const LINK = "https://rafiqi.gosto.online/administration";
const sha = (s: string) => createHash("sha256").update(s).digest();
const ref = (id: string) => id.slice(0, 4).toUpperCase();

export function statusOf(a: Alert, now = Date.now()): SosStatus {
  if (a.closedAt) return "closed";
  if (a.acknowledgedAt) return "acknowledged";
  if (!a.transmittedAt) return "failed";
  return now - Date.parse(a.transmittedAt) >= UNANSWERED_AFTER ? "unanswered" : "transmitted";
}
const view = (a: Alert): SosView => ({ status: statusOf(a), transmittedAt: a.transmittedAt, acknowledgedAt: a.acknowledgedAt, escalated: !!a.escalatedAt });

const patch = (id: string, fn: (a: Alert) => void) => store.change((d) => {
  const a = d.alerts.find((x) => x.id === id);
  if (!a) throw new DeskError("unknown", 404);
  fn(a);
  return { ...a };
});

/** Stores the alert, then tells the on-call chat, or the escalation chat when the first refuses. The message has no personal data. */
export async function sendAlert(input: z.output<typeof sosSchema>): Promise<{ id: string; token: string } & SosView> {
  const config = sosConfig();
  if (!config) throw new DeskError("unknown", 404);
  const token = randomBytes(32).toString("base64url");
  const alert: Alert = { id: randomUUID(), tokenHash: sha(token).toString("hex"), createdAt: new Date().toISOString(), ...input };
  await store.change((d) => { d.alerts.push(alert); });
  const text = `🚨 ALERTE SOS ${ref(alert.id)}. Un étudiant attend. Ouvre l'administration et prends-la en charge :\n${LINK}`;
  const first = await telegram(text, config.chat);
  const second = first ? false : await telegram(text, config.escalation);
  if (!first && !second) return { id: alert.id, token, ...view(alert) };
  const at = new Date().toISOString();
  const sent = await patch(alert.id, (a) => { a.transmittedAt = at; if (second) a.escalatedAt = at; });
  // The student's screen asks again every few seconds and triggers the same check, should this process stop first.
  setTimeout(() => void escalate(alert.id).catch((e) => console.error("sos: escalation failed", e)), ESCALATE_AFTER + 1_000).unref();
  return { id: alert.id, token, ...view(sent) };
}

/** Tells the second chat once when nobody has taken the alert. Claimed before sending, given back if Telegram refuses. */
export async function escalate(id: string, now = Date.now()): Promise<void> {
  const config = sosConfig();
  if (!config) return;
  let mine = false;
  await patch(id, (a) => {
    if (a.acknowledgedAt || a.closedAt || a.escalatedAt || !a.transmittedAt || now - Date.parse(a.transmittedAt) < ESCALATE_AFTER) return;
    a.escalatedAt = new Date(now).toISOString();
    mine = true;
  });
  if (mine && !(await telegram(`🚨 ALERTE SOS ${ref(id)} SANS RÉPONSE depuis 3 minutes. Prends-la en charge :\n${LINK}`, config.escalation)))
    await patch(id, (a) => { delete a.escalatedAt; });
}

export async function alertStatus(id: string, token: string): Promise<SosView> {
  const find = async () => (await store.read()).alerts.find((x) => x.id === id);
  let a = await find();
  if (!a || !timingSafeEqual(sha(token), Buffer.from(a.tokenHash, "hex"))) throw new DeskError("unknown", 404);
  if (statusOf(a) !== "failed" && !a.acknowledgedAt && !a.escalatedAt) { await escalate(id); a = (await find()) ?? a; }
  return view(a);
}

export const adminAlerts = async (): Promise<AdminAlert[]> => (await store.read()).alerts.map((a) => ({ ...a, tokenHash: undefined, status: statusOf(a) })).reverse();
export const acknowledge = (id: string, by: string) => patch(id, (a) => { a.acknowledgedAt ??= new Date().toISOString(); a.acknowledgedBy ??= by; });
export const closeAlert = (id: string, by: string) => patch(id, (a) => { a.acknowledgedAt ??= new Date().toISOString(); a.acknowledgedBy ??= by; a.closedAt ??= new Date().toISOString(); });

/** The place is erased a day after the alert is closed, the alert after 90 days. An open one is never erased by the clock. */
export const expireAlerts = (now = Date.now()) => store.change((d) => {
  const age = (a: Alert) => now - Date.parse(a.closedAt ?? "");
  d.alerts = d.alerts.filter((a) => !(age(a) > 90 * DAY));
  for (const a of d.alerts) if (age(a) > DAY) delete a.position;
});

import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import type { sosSchema, SosStatus, SosView } from "@/features/sos/schema";
import { sendToken } from "@/server/crypto/sendToken";
import { telegram } from "@/server/desk/alert";
import { DeskError } from "@/server/desk/store";
import { logError } from "@/server/log";
import { createStore } from "@/server/storage/store";
import { sosConfig } from "./config";

/**
 * SOS alerts. A status is only ever what really happened: "transmitted" once Telegram accepted the message,
 * "acknowledged" once a person of the team pressed the button in the administration. Stored encrypted.
 */
interface Alert {
  id: string; tokenHash: string; createdAt: string; phone: string; message?: string; position?: { lat: number; lon: number }; lang: "fr" | "ar" | "en";
  /** While a process is telling the chats, until this time at most. */
  sendingUntil?: string;
  transmittedAt?: string; escalatedAt?: string; acknowledgedAt?: string; acknowledgedBy?: string; closedAt?: string;
}
export type AdminAlert = Omit<Alert, "tokenHash" | "sendingUntil"> & { tokenHash?: undefined; sendingUntil?: undefined; status: SosStatus };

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

/** Two chats at 5 seconds each, and a margin. */
const SENDING = 15_000;

/**
 * Stores the alert, then tells the on-call chat, or the escalation chat when the first refuses. The message has no
 * personal data. The same key is the same alert: if it was already transmitted the answer says so, if another process
 * is sending it this one waits for the result, and if nobody was told it is sent again.
 */
export async function sendAlert(input: z.output<typeof sosSchema>, key?: string): Promise<{ id: string; token: string } & SosView> {
  const config = sosConfig();
  if (!config) throw new DeskError("unknown", 404);
  const token = sendToken("sos", key), tokenHash = sha(token).toString("hex");
  const until = () => new Date(Date.now() + SENDING).toISOString();
  const claim = () => store.change((d) => {
    const known = key && d.alerts.find((x) => x.tokenHash === tokenHash);
    if (!known) {
      const made: Alert = { id: randomUUID(), tokenHash, createdAt: new Date().toISOString(), ...input, sendingUntil: until() };
      d.alerts.push(made);
      return { alert: { ...made }, mine: true };
    }
    if (input.position) known.position = input.position;
    const mine = !known.transmittedAt && !known.closedAt && !(Date.parse(known.sendingUntil ?? "") > Date.now());
    if (mine) known.sendingUntil = until();
    return { alert: { ...known }, mine };
  });
  let { alert, mine } = await claim();
  while (!mine && !alert.transmittedAt && !alert.closedAt) {
    await new Promise((r) => setTimeout(r, 250));
    const now = (await store.read()).alerts.find((x) => x.id === alert.id);
    // The other attempt is over and nobody was told: say so. Pressing again tries again.
    if (now && !now.transmittedAt && !now.sendingUntil) return { id: now.id, token, ...view(now) };
    ({ alert, mine } = await claim());
  }
  if (!mine) return { id: alert.id, token, ...view(alert) };
  const text = `🚨 ALERTE SOS ${ref(alert.id)}. Un étudiant attend. Ouvre l'administration et prends-la en charge :\n${LINK}`;
  const first = await telegram(text, config.chat);
  const second = first ? false : await telegram(text, config.escalation);
  if (!first && !second) return { id: alert.id, token, ...view(await patch(alert.id, (a) => { delete a.sendingUntil; })) };
  const at = new Date().toISOString();
  const sent = await patch(alert.id, (a) => { delete a.sendingUntil; a.transmittedAt = at; if (second) a.escalatedAt = at; });
  // The student's screen asks again every few seconds and triggers the same check, should this process stop first.
  setTimeout(() => void escalate(alert.id).catch((e: unknown) => logError("sos: escalation failed", e)), ESCALATE_AFTER + 1_000).unref();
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

export const adminAlerts = async (): Promise<AdminAlert[]> => (await store.read()).alerts.map((a) => ({ ...a, tokenHash: undefined, sendingUntil: undefined, status: statusOf(a) })).reverse();
export const acknowledge = (id: string, by: string) => patch(id, (a) => { a.acknowledgedAt ??= new Date().toISOString(); a.acknowledgedBy ??= by; });
export const closeAlert = (id: string, by: string) => patch(id, (a) => { a.acknowledgedAt ??= new Date().toISOString(); a.acknowledgedBy ??= by; a.closedAt ??= new Date().toISOString(); });

/** The place is erased a day after the alert is closed, the alert after 90 days. An open one is never erased by the clock. */
export const expireAlerts = (now = Date.now()) => store.change((d) => {
  const age = (a: Alert) => now - Date.parse(a.closedAt ?? "");
  d.alerts = d.alerts.filter((a) => !(age(a) > 90 * DAY));
  for (const a of d.alerts) if (age(a) > DAY) delete a.position;
});

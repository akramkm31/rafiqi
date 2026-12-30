import { stat, unlink } from "node:fs/promises";
import { ring } from "@/server/crypto/vault";
import { alertDisk, flushAlerts } from "@/server/desk/alert";
import { expireOffers } from "@/server/desk/offers";
import { expireTickets } from "@/server/desk/store";
import { logError } from "@/server/log";
import { maintainRafiqi } from "@/server/rafiqi/maintain";
import { expireAlerts } from "@/server/sos/store";
import { sosConfig } from "@/server/sos/config";
import "@/server/desk/members";
import "@/server/friends/store";
import { encrypting } from "./data";
import { checkDisk, type Disk } from "./disk";
import { importedCopy, stores, onMysql } from "./store";

/** Run at start and every hour (src/instrumentation.ts). One part failing does not stop the others. */
export async function maintain() {
  const step = async (name: string, work: () => Promise<unknown>) => {
    try { await work(); } catch (e) { logError(`maintenance: ${name} failed`, e); }
  };
  try {
    encrypting();
  } catch (e) {
    // Missing or wrong key: every read and write of students' data is refused until it is corrected.
    console.error("storage: closed,", (e as Error).message);
    return;
  }
  if (process.env.NODE_ENV === "production" && process.env.RAFIQI_DATA_PLAINTEXT) console.warn("storage: RAFIQI_DATA_PLAINTEXT is ignored in production, remove it");
  await step("tickets", expireTickets);
  await step("offers", expireOffers);
  await step("sos", expireAlerts);
  await step("rafiqi", maintainRafiqi);
  for (const store of stores) {
    // Encrypts what is still in clear or under an old key; friendship posts expire here too.
    await step(store.config.name, store.maintain);
    await step("old copy", async () => {
      const copy = importedCopy(store.config);
      const s = await stat(copy).catch(() => undefined);
      if (s && Date.now() - s.mtimeMs > 30 * 86_400_000) await unlink(copy);
    });
  }
  await step("disk", async () => {
    const disk = await checkDisk(0);
    if (disk.level === "ok") return;
    console.warn(`storage: disk ${disk.level}`, disk);
    await alertDisk(disk.level === "critical" ? "le stockage est presque plein, seuls les signalements urgents sont encore acceptés." : "le stockage se remplit.");
  });
  await step("alerts", () => flushAlerts());
}

export interface Health { disk: Disk; encrypted: boolean; keyCount: number; store: "mysql" | "files"; totpKey: boolean; sos: boolean; alerts: boolean }
export const health = async (): Promise<Health> => ({
  disk: await checkDisk(),
  encrypted: encrypting(),
  keyCount: ring("RAFIQI_DATA_KEYS")?.keys.size ?? 0,
  store: onMysql() ? "mysql" : "files",
  totpKey: !!ring("RAFIQI_TOTP_KEYS"),
  sos: !!sosConfig(),
  alerts: !!process.env.TEAM_ALERT_TELEGRAM_TOKEN && !!process.env.TEAM_ALERT_TELEGRAM_CHAT_ID,
});

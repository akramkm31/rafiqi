import path from "node:path";
import { mkdir } from "node:fs/promises";
import { pseudonym } from "@/server/crypto/vault";
import { withLock } from "@/server/friends/lock";
import { dataDir, readJsonFile, writeWhole } from "./data";

/**
 * How much one person may store, by kind of request. Counted per day on disk, so it holds between processes and
 * restarts. The short limits per address (members/limits.ts) stop floods; these stop someone patient.
 */
export type QuotaKind = "ordinary" | "urgent" | "partner" | "reply" | "sos";
interface Rule { day: number; month: number }
/** A signed-in student is counted alone. Anyone else is counted by address, which a campus shares: wider. */
export const QUOTAS: Record<QuotaKind, { student: Rule; address: Rule }> = {
  ordinary: { student: { day: 10, month: 60 }, address: { day: 60, month: 600 } },
  // Counted apart: having used the ordinary allowance never stops a report.
  urgent: { student: { day: 20, month: 100 }, address: { day: 60, month: 600 } },
  partner: { student: { day: 5, month: 20 }, address: { day: 10, month: 60 } },
  reply: { student: { day: 60, month: 600 }, address: { day: 200, month: 3000 } },
  sos: { student: { day: 20, month: 100 }, address: { day: 60, month: 600 } },
};
const DAYS = 30;
const dir = () => path.join(dataDir(), "quotas");
const dayOf = (now: number) => Math.floor(now / 86_400_000);
type Counts = Record<string, Record<string, number>>;

/** Counts one use. False, and nothing counted, when the day or the last 30 days are used up. */
export async function takeQuota(kind: QuotaKind, who: { student?: string; address: string }, now = Date.now()): Promise<boolean> {
  const rule = QUOTAS[kind][who.student ? "student" : "address"];
  const key = pseudonym(`quota:${kind}:${who.student ? `s:${who.student}` : `a:${who.address}`}`);
  await mkdir(dir(), { recursive: true });
  return withLock(dir(), async () => {
    const file = path.join(dir(), "counts.json"), today = dayOf(now);
    const all = await readJsonFile<Counts>(file, {});
    for (const [k, days] of Object.entries(all)) {
      for (const d of Object.keys(days)) if (Number(d) <= today - DAYS) delete days[d];
      if (!Object.keys(days).length) delete all[k];
    }
    const mine = (all[key] ??= {});
    const total = Object.values(mine).reduce((a, b) => a + b, 0);
    if ((mine[today] ?? 0) >= rule.day || total >= rule.month) return false;
    mine[today] = (mine[today] ?? 0) + 1;
    await writeWhole(file, JSON.stringify(all));
    return true;
  });
}

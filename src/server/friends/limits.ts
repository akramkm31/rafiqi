import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { withLock } from "./lock";

/** Limits kept on disk, so a restart or a second server process does not reset them. */
export type Action = "create" | "accept" | "report" | "list" | "count";
const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Per student, then per address. Many students share one campus address, so that one is wider. */
export const LIMITS: Record<Action, { window: number; account: number; address: number }> = {
  create: { window: DAY, account: 5, address: 50 },
  accept: { window: HOUR, account: 10, address: 60 },
  report: { window: HOUR, account: 10, address: 40 },
  // Reading: enough for normal use, too slow to copy the list again and again.
  list: { window: HOUR, account: 60, address: 600 },
  count: { window: HOUR, account: 120, address: 120 },
};

const dir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
const file = () => path.join(dir(), "amitie-limits.json");
const key = (s: string) => createHash("sha256").update(s).digest("base64url");

async function read(): Promise<Record<string, number[]>> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as Record<string, number[]>;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw e;
  }
}

/** Counts one try for both the student and the address. False, and nothing counted, when either has none left. */
export function take(action: Action, studentId: string, address: string, now = Date.now()) {
  const rule = LIMITS[action];
  return withLock(dir(), async () => {
    const all = await read();
    for (const [k, times] of Object.entries(all)) if (!times.some((t) => now - t < DAY)) delete all[k];
    const wanted = [[key(`${action}:s:${studentId}`), rule.account], [key(`${action}:a:${address}`), rule.address]] as const;
    const next = wanted.map(([k, max]) => ({ k, max, recent: (all[k] ?? []).filter((t) => now - t < rule.window) }));
    if (next.some((x) => x.recent.length >= x.max)) return false;
    for (const x of next) all[x.k] = [...x.recent, now];
    await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
    return true;
  });
}

import path from "node:path";
import { mkdir } from "node:fs/promises";
import { pseudonym } from "@/server/crypto/vault";
import { withLock } from "@/server/friends/lock";
import { dataDir, readJsonFile, writeWhole } from "@/server/storage/data";

/**
 * Limits of the map search, on disk so that they hold between processes and restarts. Fixed windows: the file is
 * emptied at each new one, so it cannot grow. A campus shares one address, hence the wider number for it.
 */
export const PLACES_LIMITS = {
  /** Every search, in 5 minutes. */
  search: { windowMs: 5 * 60_000, student: 60, address: 200, all: 5_000 },
  /** Searches that need the public map servers, in an hour. */
  download: { windowMs: 3_600_000, student: 20, address: 60, all: 300 },
};
const MAX_KEYS = 5_000;
interface Window { start: number; counts: Record<string, number> }
export interface Visitor { address: string; student?: string }

/** 0 when the search may go on, else the seconds to wait. */
export async function takePlaces(kind: keyof typeof PLACES_LIMITS, who: Visitor, now = Date.now()): Promise<number> {
  const rule = PLACES_LIMITS[kind];
  const dir = path.join(dataDir(), "places-limits");
  await mkdir(dir, { recursive: true });
  const wanted: [string, number][] = [["all", rule.all], [pseudonym(`places:a:${who.address}`), rule.address]];
  if (who.student) wanted.push([pseudonym(`places:s:${who.student}`), rule.student]);
  return withLock(dir, async () => {
    const file = path.join(dir, `${kind}.json`), start = Math.floor(now / rule.windowMs) * rule.windowMs;
    let w = await readJsonFile<Window>(file, { start, counts: {} });
    if (w.start !== start) w = { start, counts: {} };
    const full = wanted.some(([k, max]) => (w.counts[k] ?? 0) >= max) || Object.keys(w.counts).length >= MAX_KEYS;
    if (full) return Math.max(1, Math.ceil((start + rule.windowMs - now) / 1000));
    for (const [k] of wanted) w.counts[k] = (w.counts[k] ?? 0) + 1;
    await writeWhole(file, JSON.stringify(w));
    return 0;
  });
}

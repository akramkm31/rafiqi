import { readdir, stat, statfs } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "./data";

/**
 * Space left for the data. Shared hosting reports the disk of the whole machine, not the account's part, so the
 * size of the data folder has its own limit (RAFIQI_DATA_MAX_MB, 500 by default).
 */
export type DiskLevel = "ok" | "low" | "critical";
export interface Disk { level: DiskLevel; usedMb: number; maxMb: number; freeMb?: number }

const MB = 1_048_576;
const limitMb = () => { const n = Number(process.env.RAFIQI_DATA_MAX_MB); return Number.isFinite(n) && n > 0 ? n : 500; };

async function size(dir: string): Promise<number> {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const at = path.join(dir, entry.name);
    total += entry.isDirectory() ? await size(at) : (await stat(at).catch(() => undefined))?.size ?? 0;
  }
  return total;
}

export function levelOf(usedMb: number, maxMb: number, freeMb = Infinity): DiskLevel {
  if (usedMb >= maxMb * 0.95 || freeMb < 100) return "critical";
  return usedMb >= maxMb * 0.75 || freeMb < 500 ? "low" : "ok";
}

let seen: { at: number; dir: string; disk: Disk } | undefined;
export async function checkDisk(maxAge = 60_000): Promise<Disk> {
  const dir = dataDir();
  if (seen && seen.dir === dir && Date.now() - seen.at < maxAge) return seen.disk;
  const usedMb = (await size(dir)) / MB, maxMb = limitMb();
  const fs = await statfs(dir).catch(() => undefined);
  const freeMb = fs ? (fs.bavail * fs.bsize) / MB : undefined;
  const disk = { level: levelOf(usedMb, maxMb, freeMb), usedMb: Math.round(usedMb * 10) / 10, maxMb, freeMb: freeMb === undefined ? undefined : Math.round(freeMb) };
  seen = { at: Date.now(), dir, disk };
  return disk;
}

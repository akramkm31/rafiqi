import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { withLock } from "@/server/friends/lock";

/**
 * Sign-in and activation tries, kept on disk: a restart or a second server process does not reset them.
 * A try is counted before the password is checked, under a lock, so parallel requests cannot slip past.
 */
const MINUTE = 60_000, DAY = 1_440 * MINUTE;

const dir = () => path.join(process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data"), "member-limits");
const file = () => path.join(dir(), "tries.json");
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");

/** Per address (wide: a campus shares one), then per student number, short and long. */
const rules = (address: string, matricule: string) => [
  { key: hash(`a:${address}`), max: 30, window: 15 * MINUTE },
  { key: hash(`s:${matricule}`), max: 8, window: 15 * MINUTE },
  { key: hash(`d:${matricule}`), max: 24, window: DAY },
];

type Rule = ReturnType<typeof rules>[number];

async function read(): Promise<Record<string, number[]>> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as Record<string, number[]>;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw e;
  }
}

async function save(all: Record<string, number[]>) {
  await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
  await rename(`${file()}.tmp`, file());
}

/** Administration sign-in: per address, then per account whatever the address. */
const adminRules = (address: string, account: string): Rule[] => [
  { key: hash(`admin-a:${address}`), max: 10, window: 15 * MINUTE },
  { key: hash(`admin-s:${account}`), max: 30, window: 15 * MINUTE },
];

/** Counts one try against every rule. False, and nothing counted, when any of them has none left. */
function takeAll(wanted: Rule[], now: number) {
  return withLock(dir(), async () => {
    const all = await read();
    for (const [k, times] of Object.entries(all)) if (!times.some((t) => now - t < DAY)) delete all[k];
    const next = wanted.map((r) => ({ ...r, recent: (all[r.key] ?? []).filter((t) => now - t < r.window) }));
    if (next.some((r) => r.recent.length >= r.max)) return false;
    for (const r of next) all[r.key] = [...r.recent, now];
    await save(all);
    return true;
  });
}

/** Gives the latest try back after a success. */
function releaseAll(wanted: Rule[]) {
  return withLock(dir(), async () => {
    const all = await read();
    for (const { key } of wanted) all[key]?.pop();
    await save(all);
  });
}

export const takeAdminTry = (address: string, account: string, now = Date.now()) => takeAll(adminRules(address, account), now);
export const releaseAdminTry = (address: string, account: string) => releaseAll(adminRules(address, account));
export const takeTry = (address: string, matricule: string, now = Date.now()) => takeAll(rules(address, matricule), now);
export const releaseTry = (address: string, matricule: string) => releaseAll(rules(address, matricule));

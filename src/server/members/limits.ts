import { pseudonym } from "@/server/crypto/vault";
import { readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { withLock } from "@/server/friends/lock";

/**
 * Tries kept on disk: a restart or a second server process does not reset them (the host stops an idle process
 * after five minutes and runs several at times).
 * A try is counted before the password is checked, under a lock, so parallel requests cannot slip past.
 */
const MINUTE = 60_000, DAY = 1_440 * MINUTE;

const dir = () => path.join(process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data"), "member-limits");
const file = () => path.join(dir(), "tries.json");
const hash = pseudonym;

/**
 * Per address (wide: a campus shares one), then per student number, short and long. A device where this student
 * already signed in has its own allowance: a stranger guessing elsewhere cannot lock the student out of it.
 */
const rules = (address: string, matricule: string, device?: string) => {
  const who = device ? `v:${device}` : matricule;
  return [
    { key: hash(`a:${address}`), max: 30, window: 15 * MINUTE },
    { key: hash(`s:${who}`), max: 8, window: 15 * MINUTE },
    { key: hash(`d:${who}`), max: 24, window: DAY },
  ];
};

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

type Rule = ReturnType<typeof rules>[number];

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

export const takeTry = (address: string, matricule: string, device?: string, now = Date.now()) => takeAll(rules(address, matricule, device), now);
export const releaseTry = (address: string, matricule: string, device?: string) => releaseAll(rules(address, matricule, device));
/** Messages sent without an account, per address. */
const SENDS = { desk: 30, amitie: 20, urgent: 30, erase: 10, export: 10 } as const; // "urgent" apart: ordinary requests never use up a report's turn
export const takeSendTry = (route: keyof typeof SENDS, address: string, now = Date.now()) =>
  takeAll([{ key: hash(`send-${route}:${address}`), max: SENDS[route], window: 15 * MINUTE }], now);
export const takeAdminTry = (address: string, account: string, now = Date.now()) => takeAll(adminRules(address, account), now);
export const releaseAdminTry = (address: string, account: string) => releaseAll(adminRules(address, account));

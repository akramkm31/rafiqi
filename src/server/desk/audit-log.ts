import { createHmac } from "node:crypto";
import { appendFile, open, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isSealed, ring, seal, unseal } from "../crypto/vault";
import { withLock } from "../friends/lock";

/**
 * The administration log: one JSON line per event, each signed together with the signature of the line
 * before it. Editing, removing or reordering a line is detected. The newest signature is also kept in a second
 * file, so cutting the end of the log (or deleting it) is detected too, and stays visible after new entries.
 * Not detected: someone who also deletes that second file or puts back an older copy of both, or who holds the
 * signing key (set RAFIQI_AUDIT_KEY to keep the key off the disk).
 * Addresses are encrypted when a data key is set; the signature covers the encrypted form.
 */
export type Outcome = "allowed" | "ok" | "denied" | "failed";
export interface LogEntry { at: string; ip: string; admin?: string; role?: string; session?: string; action: string; target?: string; outcome: Outcome; meta?: Record<string, number | string> }
type Line = LogEntry & { prev?: string; mac?: string };

const file = (dir: string) => path.join(dir, "desk-audit.log");
const headFile = (dir: string) => path.join(dir, "desk-audit.head");
const macOf = (key: string, line: Line) => createHmac("sha256", process.env.RAFIQI_AUDIT_KEY || key).update(JSON.stringify(line)).digest("hex");

/** The signature of the newest line, or "" when no line was written since this file exists. */
const readHead = (dir: string) =>
  readFile(headFile(dir), "utf8").catch((e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return ""; throw e; });

async function lastLine(dir: string): Promise<Line> {
  let handle;
  try {
    handle = await open(file(dir), "r");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {} as Line;
    throw e;
  }
  try {
    const { size } = await handle.stat();
    const tail = Buffer.alloc(Math.min(size, 8192));
    await handle.read(tail, 0, tail.length, size - tail.length);
    return JSON.parse(tail.toString("utf8").trimEnd().split("\n").at(-1) || "{}") as Line;
  } catch (e) {
    if (e instanceof SyntaxError) return {} as Line; // a damaged last line: verification will report it
    throw e;
  } finally {
    await handle.close();
  }
}

/** A crash between the two writes leaves the second file one line behind: that is not tampering. */
const matches = (head: string, last: Line) => !head || head === last.mac || head === last.prev;

const hideIp = (ip: string) => (ring("RAFIQI_DATA_KEYS") ? seal("RAFIQI_DATA_KEYS", "audit.ip", ip) : ip);
/** A key that is gone hides the address, not the whole log. */
const showIp = (ip: string) => { try { return isSealed(ip) ? unseal("RAFIQI_DATA_KEYS", "audit.ip", ip) : ip; } catch { return "?"; } };

export function appendEntry(dir: string, key: string, entry: LogEntry) {
  return withLock(path.join(dir, "desk-audit-lock"), async () => {
    const last = await lastLine(dir), head = await readHead(dir);
    // When lines are missing, the next one still points to the signature that is gone: the break stays in the log.
    const line: Line = { ...entry, ip: hideIp(entry.ip), prev: matches(head, last) ? last.mac ?? "" : head };
    const mac = macOf(key, line);
    await appendFile(file(dir), `${JSON.stringify({ ...line, mac })}\n`, { mode: 0o600 });
    await writeFile(`${headFile(dir)}.tmp`, mac, { mode: 0o600 });
    await rename(`${headFile(dir)}.tmp`, headFile(dir));
  });
}

/** The newest entries first, and whether the whole chain still holds. */
export const readLog = (dir: string, key: string, limit = 200) => withLock(path.join(dir, "desk-audit-lock"), async () => {
  const text = await readFile(file(dir), "utf8").catch((e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return ""; throw e; });
  let intact = matches(await readHead(dir), await lastLine(dir)), previous = "";
  const entries: LogEntry[] = [];
  for (const raw of text.split("\n").filter(Boolean)) {
    let parsed: Line;
    try {
      parsed = JSON.parse(raw) as Line;
    } catch {
      intact = false;
      continue;
    }
    const { mac, ...line } = parsed;
    // Lines written before signing was added are accepted only ahead of the first signed one.
    if (mac ? line.prev !== previous || mac !== macOf(key, line) : previous !== "") intact = false;
    previous = mac ?? previous;
    const { prev, ...entry } = line;
    void prev;
    entries.push({ ...entry, ip: showIp(entry.ip) });
  }
  return { intact, entries: entries.slice(-limit).reverse() };
});

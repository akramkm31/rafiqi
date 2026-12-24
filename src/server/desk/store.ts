import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { readFile, rename, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import type { NewTicket, Receipt, TicketKind, TicketStatus, TicketView } from "@/features/support/schema";
import { withLock } from "@/server/friends/lock";

/**
 * Students' requests and complaints, and the team's announcements. One JSON file outside the app folder
 * (every deploy replaces the app folder). The host runs several Node processes at times, so every change takes
 * a lock on disk. Move to the database when the site has one.
 */
type Message = { fromTeam: boolean; body: string; at: string };
interface StoredTicket {
  id: string;
  tokenHash: string;
  kind: TicketKind;
  category: string;
  status: TicketStatus;
  urgent: boolean;
  name?: string;
  contact?: string;
  lang: "fr" | "ar" | "en";
  createdAt: string;
  updatedAt: string;
  thread: Message[];
}
export type AdminTicket = Omit<StoredTicket, "tokenHash">;
export interface Announcement { id: string; title: string; body: string; at: string }
interface Data { tickets: StoredTicket[]; announcements: Announcement[] }

export class DeskError extends Error {
  constructor(public code: "validation" | "unknown" | "limit" | "full" | "unauthorized" | "forbidden", public status: number) { super(code); }
}

const dir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
const file = () => path.join(dir(), "desk.json");
const MAX_TICKETS = 20_000, MAX_THREAD = 200;
/** Places only urgent requests may use, so ordinary ones can never fill the box for a harassment report. */
const URGENT_RESERVE = 5_000;

let cached: { stamp: string; data: Data } | undefined;
/** Parsed again only when the file has changed. Callers other than change() must not modify the result. */
async function read(): Promise<Data> {
  try {
    const s = await stat(file());
    const stamp = `${file()}:${s.ino}:${s.mtimeMs}:${s.size}`;
    if (cached?.stamp !== stamp) cached = { stamp, data: JSON.parse(await readFile(file(), "utf8")) as Data };
    return cached.data;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { tickets: [], announcements: [] };
    throw e;
  }
}

/** One change at a time, also between server processes, written to a temporary file first so a crash can't leave half a file. */
function change<T>(fn: (data: Data) => T): Promise<T> {
  return withLock(path.join(dir(), "desk-lock"), async () => {
    const data = await read();
    cached = undefined; // fn edits this copy: never serve it unless it was written
    const out = fn(data);
    await writeFile(`${file()}.tmp`, JSON.stringify(data), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
    return out;
  });
}

const sha = (s: string) => createHash("sha256").update(s).digest();
const owns = (t: StoredTicket, token: string) => timingSafeEqual(sha(token), Buffer.from(t.tokenHash, "hex"));
const now = () => new Date().toISOString();

export function createTicket(input: { kind: TicketKind; category: string; message: string; name?: string; contact?: string; lang: NewTicket["lang"] }): Promise<Receipt> {
  const token = randomBytes(32).toString("base64url");
  return change((d) => {
    const urgent = input.kind === "harassment" || input.category === "safety";
    if (d.tickets.length >= (urgent ? MAX_TICKETS : MAX_TICKETS - URGENT_RESERVE)) throw new DeskError("full", 503);
    const at = now();
    const t: StoredTicket = {
      id: randomUUID(), tokenHash: sha(token).toString("hex"), kind: input.kind, category: input.category,
      status: "sent", urgent,
      name: input.name, contact: input.contact, lang: input.lang, createdAt: at, updatedAt: at,
      thread: [{ fromTeam: false, body: input.message, at }],
    };
    d.tickets.push(t);
    return { id: t.id, token };
  });
}

/** Only the tickets whose token matches: an id alone reveals nothing. */
export async function ticketsFor(receipts: Receipt[]): Promise<TicketView[]> {
  if (!receipts.length) return [];
  const tokens = new Map(receipts.map((r) => [r.id, r.token]));
  return (await read()).tickets
    .filter((t) => tokens.has(t.id) && owns(t, tokens.get(t.id)!))
    .reverse()
    .map(({ id, kind, category, status, createdAt, thread }) => ({ id, kind, category, status, createdAt, thread }));
}

export function addStudentReply(receipt: Receipt, body: string): Promise<void> {
  return change((d) => {
    const t = d.tickets.find((x) => x.id === receipt.id);
    if (!t || !owns(t, receipt.token)) throw new DeskError("unknown", 404);
    if (t.thread.length >= MAX_THREAD) throw new DeskError("full", 409);
    t.thread.push({ fromTeam: false, body, at: now() });
    t.status = "sent";
    t.updatedAt = now();
  });
}

export async function announcements(): Promise<Announcement[]> {
  return (await read()).announcements;
}

/* ───────── Administration. The route checks the session before calling any of these. ───────── */

export async function adminData(): Promise<{ tickets: AdminTicket[]; announcements: Announcement[] }> {
  const d = await read();
  return {
    announcements: d.announcements,
    tickets: d.tickets.map((t): AdminTicket => ({ id: t.id, kind: t.kind, category: t.category, status: t.status, urgent: t.urgent, name: t.name, contact: t.contact, lang: t.lang, createdAt: t.createdAt, updatedAt: t.updatedAt, thread: t.thread })),
  };
}

/** A request the caller may not see. Answered exactly like a missing one, so nothing is revealed. */
export class Hidden extends DeskError {
  constructor() { super("unknown", 404); }
}

type MaySee = (t: AdminTicket) => boolean;

/** Checked inside the change itself: a request can become confidential between two calls. */
function find(d: Data, id: string, maySee?: MaySee) {
  const t = d.tickets.find((x) => x.id === id);
  if (!t) throw new DeskError("unknown", 404);
  if (maySee && !maySee(t)) throw new Hidden();
  return t;
}

export function teamReply(id: string, body: string, maySee?: MaySee) {
  return change((d) => {
    const t = find(d, id, maySee);
    t.thread.push({ fromTeam: true, body, at: now() });
    t.status = "answered";
    t.updatedAt = now();
  });
}

export function setStatus(id: string, status: TicketStatus, maySee?: MaySee) {
  return change((d) => {
    const t = find(d, id, maySee);
    t.status = status;
    t.updatedAt = now();
  });
}

export function deleteTicket(id: string) {
  return change((d) => { d.tickets.splice(d.tickets.indexOf(find(d, id)), 1); });
}

export function announce(title: string, body: string) {
  return change((d) => {
    d.announcements.unshift({ id: randomUUID(), title, body, at: now() });
    d.announcements.splice(50);
  });
}

export function unannounce(id: string) {
  return change((d) => {
    const i = d.announcements.findIndex((a) => a.id === id);
    if (i < 0) throw new DeskError("unknown", 404);
    d.announcements.splice(i, 1);
  });
}

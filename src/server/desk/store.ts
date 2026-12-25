import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { isPartnerRequest, type NewTicket, type Receipt, type TicketKind, type TicketStatus, type TicketView } from "@/features/support/schema";
import { sendToken } from "@/server/crypto/sendToken";
import { checkDisk } from "@/server/storage/disk";
import { createStore } from "@/server/storage/store";

/**
 * Students' requests and complaints, and the team's announcements. Stored encrypted, in files or in MySQL:
 * see src/server/storage/store.ts. How long each kind is kept: docs/retention.md.
 */
type Message = { fromTeam: boolean; body: string; at: string };
interface StoredTicket {
  id: string;
  tokenHash: string;
  /** Member id of a signed-in sender. Never set on a harassment or safety report. */
  ownerId?: string;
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
export type AdminTicket = Omit<StoredTicket, "tokenHash" | "ownerId">;
export interface Announcement { id: string; title: string; body: string; at: string }
type Data = { tickets: StoredTicket[]; announcements: Announcement[] };

export class DeskError extends Error {
  constructor(public code: "validation" | "unknown" | "limit" | "full" | "unauthorized" | "forbidden" | "wait" | "quota" | "consent", public status: number) { super(code); }
}

const MAX_TICKETS = 20_000, MAX_THREAD = 200;
/** Places only urgent requests may use, so ordinary ones can never fill the box for a harassment report. */
const URGENT_RESERVE = 5_000;
/** Messages a student may add before the team answers. */
const MAX_WAITING = 10;

const store = createStore<Data>({ name: "desk", lists: ["tickets", "announcements"], lock: "desk-lock" });
const { read, change } = store;

const DAY = 86_400_000;
/** Days since the last event, by nature of the request. */
export const RETENTION = { closedAnonymous: 90, closed: 180, abandoned: 365, urgentClosed: 730 } as const;

/** Archives, then erases. An open urgent report is never erased by the clock: a person decides. */
function expire(d: Data, now: number) {
  const age = (t: StoredTicket) => (now - Date.parse(t.updatedAt)) / DAY; // NaN on an unreadable date: kept
  d.tickets = d.tickets.filter((t) => {
    if (t.urgent) return !(t.status === "closed" && age(t) > RETENTION.urgentClosed);
    return !(age(t) > (t.status === "closed" ? RETENTION.closed : RETENTION.abandoned));
  });
  for (const t of d.tickets) {
    if (t.urgent || t.status !== "closed" || isPartnerRequest(t.category) || !(age(t) > RETENTION.closedAnonymous)) continue;
    delete t.name;
    delete t.contact;
    delete t.ownerId;
  }
}
export const expireTickets = (now = Date.now()) => change((d) => expire(d, now));

const sha = (s: string) => createHash("sha256").update(s).digest();
const holds = (t: StoredTicket, token: string) => timingSafeEqual(sha(token), Buffer.from(t.tokenHash, "hex"));
const now = () => new Date().toISOString();

export const isUrgent = (t: { kind: TicketKind; category: string }) => t.kind === "harassment" || t.category === "safety";

/** `repeated`: this key was already used, the request is the first one. */
export async function createTicket(input: { kind: TicketKind; category: string; message: string; name?: string; contact?: string; lang: NewTicket["lang"] }, ownerId?: string, key?: string): Promise<Receipt & { repeated?: true }> {
  const token = sendToken("ticket", key), tokenHash = sha(token).toString("hex");
  const urgent = isUrgent(input);
  // The last megabytes are for reports: an ordinary request is refused before the disk is really full.
  if (!urgent && (await checkDisk()).level === "critical") throw new DeskError("full", 503);
  return change((d) => {
    const first = key && d.tickets.find((t) => t.tokenHash === tokenHash);
    if (first) return { id: first.id, token, repeated: true as const };
    const max = urgent ? MAX_TICKETS : MAX_TICKETS - URGENT_RESERVE;
    if (d.tickets.length >= max) expire(d, Date.now());
    if (d.tickets.length >= max) throw new DeskError("full", 503);
    const at = now();
    const t: StoredTicket = {
      id: randomUUID(), tokenHash, ownerId: urgent ? undefined : ownerId, kind: input.kind, category: input.category,
      status: "sent", urgent,
      name: input.name, contact: input.contact, lang: input.lang, createdAt: at, updatedAt: at,
      thread: [{ fromTeam: false, body: input.message, at }],
    };
    d.tickets.push(t);
    return { id: t.id, token };
  });
}

/** Only the tickets whose token matches, or that this signed-in student sent: an id alone reveals nothing. */
export async function ticketsFor(receipts: Receipt[], studentId?: string, max = 100): Promise<TicketView[]> {
  if (!receipts.length && !studentId) return [];
  const tokens = new Map(receipts.map((r) => [r.id, r.token]));
  return (await read()).tickets
    .filter((t) => (studentId && t.ownerId === studentId) || (tokens.has(t.id) && holds(t, tokens.get(t.id)!)))
    .reverse()
    .slice(0, max)
    .map(({ id, kind, category, status, createdAt, thread }) => ({ id, kind, category, status, createdAt, thread }));
}

type Proof = { id: string; token?: string };
const owns = (t: StoredTicket, proof: Proof, studentId?: string) =>
  (!!studentId && t.ownerId === studentId) || (!!proof.token && holds(t, proof.token));

export function addStudentReply(proof: Proof, body: string, studentId?: string): Promise<void> {
  return change((d) => {
    const t = d.tickets.find((x) => x.id === proof.id);
    if (!t || !owns(t, proof, studentId)) throw new DeskError("unknown", 404);
    if (t.thread.length >= MAX_THREAD) throw new DeskError("full", 409);
    if (t.thread.length - 1 - t.thread.findLastIndex((m) => m.fromTeam) >= MAX_WAITING) throw new DeskError("wait", 409);
    t.thread.push({ fromTeam: false, body, at: now() });
    t.status = "sent";
    t.updatedAt = now();
  });
}

/** Erases what this person sent, proven by the session or by each request's token. Returns the ids erased. */
export function eraseSender(receipts: Receipt[], studentId?: string): Promise<string[]> {
  const tokens = new Map(receipts.map((r) => [r.id, r.token]));
  return change((d) => {
    const gone = d.tickets.filter((t) => owns(t, { id: t.id, token: tokens.get(t.id) }, studentId)).map((t) => t.id);
    d.tickets = d.tickets.filter((t) => !gone.includes(t.id));
    return gone;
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

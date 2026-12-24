import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { z } from "zod";
import type { newTicketSchema, Receipt, TicketKind, TicketStatus, TicketView } from "@/features/support/schema";
import type { AdminRole, Viewer } from "../auth/access";
import { newSessionToken, sha256 } from "../auth/codes";
import { isSealed, ring, seal, unseal } from "../crypto/vault";
import { db } from "../db/client";
import { auditLog, ticketMessages, tickets } from "../db/schema";
import { isConfidential } from "../desk/permissions";

/** Which team roles may read each kind. Harassment reports are restricted further than the rest. */
const READERS: Record<TicketKind, readonly AdminRole[]> = {
  help: ["support", "moderator"],
  obstacle: ["support", "moderator", "editor"],
  harassment: ["moderator"],
};
export const INBOX_ROLES: readonly AdminRole[] = ["support", "moderator", "editor"];
export const readableKinds = (viewer: Viewer) =>
  (Object.keys(READERS) as TicketKind[]).filter((k) => viewer.roles.some((r) => r === "super" || (READERS[k] as readonly string[]).includes(r)));
/** Same rule as /administration: health, safety, harassment and discrimination stay with moderators. */
const readsConfidential = (viewer: Viewer) => viewer.roles.some((r) => r === "super" || r === "moderator");

/* Personal fields are encrypted with RAFIQI_DATA_KEYS, each tied to its request. Older rows in clear are still read. */
const hide = <T extends string | undefined>(field: string, id: string, text: T) =>
  (text && ring("RAFIQI_DATA_KEYS") ? seal("RAFIQI_DATA_KEYS", `support.${field}:${id}`, text) : text) as T;
const show = <T extends string | null>(field: string, id: string, text: T) =>
  (isSealed(text) ? unseal("RAFIQI_DATA_KEYS", `support.${field}:${id}`, text) : text) as T;
const open = (t: Row): Row => ({ ...t, senderName: show("name", t.id, t.senderName), contact: show("contact", t.id, t.contact) });

export async function createTicket(input: z.output<typeof newTicketSchema>): Promise<Receipt> {
  const token = newSessionToken(), id = randomUUID();
  return db().transaction(async (tx) => {
    await tx.insert(tickets).values({
      id,
      kind: input.kind,
      category: input.category,
      urgent: input.kind === "harassment" || input.category === "safety",
      senderName: hide("name", id, input.name),
      contact: hide("contact", id, input.contact),
      lang: input.lang,
      accessTokenHash: sha256(token),
    });
    await tx.insert(ticketMessages).values({ ticketId: id, fromTeam: false, body: hide("body", id, input.message) });
    return { id, token };
  });
}

type Reader = Pick<ReturnType<typeof db>, "select">;
async function threads(ids: string[], from: Reader = db()) {
  const rows = ids.length
    ? await from.select().from(ticketMessages).where(inArray(ticketMessages.ticketId, ids)).orderBy(asc(ticketMessages.createdAt))
    : [];
  return (id: string) => rows.filter((m) => m.ticketId === id).map((m) => ({ fromTeam: m.fromTeam, body: show("body", id, m.body), at: m.createdAt.toISOString() }));
}

/** Only the tickets whose token matches: an id alone reveals nothing. */
export async function ticketsFor(receipts: Receipt[]): Promise<TicketView[]> {
  if (!receipts.length) return [];
  const hashes = new Map(receipts.map((r) => [r.id, sha256(r.token)]));
  const rows = await db().select().from(tickets).where(inArray(tickets.id, [...hashes.keys()])).orderBy(desc(tickets.createdAt));
  const mine = rows.filter((t) => t.accessTokenHash === hashes.get(t.id));
  const thread = await threads(mine.map((t) => t.id));
  return mine.map((t) => ({ id: t.id, kind: t.kind, category: t.category, status: t.status, createdAt: t.createdAt.toISOString(), thread: thread(t.id) }));
}

export async function addStudentReply(receipt: Receipt, body: string): Promise<boolean> {
  const [ticket] = await db().select({ id: tickets.id }).from(tickets)
    .where(and(eq(tickets.id, receipt.id), eq(tickets.accessTokenHash, sha256(receipt.token)))).limit(1);
  if (!ticket) return false;
  await db().transaction(async (tx) => {
    await tx.insert(ticketMessages).values({ ticketId: ticket.id, fromTeam: false, body: hide("body", ticket.id, body) });
    await tx.update(tickets).set({ status: "sent" }).where(eq(tickets.id, ticket.id));
  });
  return true;
}

/* ───────── Team side. Callers check the session first; these filter by role. ───────── */

export async function inbox(viewer: Viewer, showClosed: boolean) {
  const kinds = readableKinds(viewer);
  if (!kinds.length) return [];
  const rows = (await db().select().from(tickets)
    .where(and(inArray(tickets.kind, kinds), showClosed ? eq(tickets.status, "closed") : ne(tickets.status, "closed")))
    .orderBy(desc(tickets.urgent), asc(tickets.createdAt))
    .limit(200)).map(open);
  if (readsConfidential(viewer)) return rows;
  const thread = await threads(rows.map((t) => t.id));
  return rows.filter((t) => !isConfidential({ ...t, thread: thread(t.id) }));
}

type Row = typeof tickets.$inferSelect;
async function visible(viewer: Viewer, ticket: Row | undefined, from?: Reader) {
  if (!ticket || !readableKinds(viewer).includes(ticket.kind)) return undefined;
  const full = { ...open(ticket), thread: (await threads([ticket.id], from))(ticket.id) };
  return readsConfidential(viewer) || !isConfidential(full) ? full : undefined;
}

export async function ticketForTeam(viewer: Viewer, id: string) {
  const [ticket] = await db().select().from(tickets).where(eq(tickets.id, id)).limit(1);
  return visible(viewer, ticket);
}

/** Only from "sent": an answer given meanwhile is not undone. */
export async function markRead(id: string) {
  await db().update(tickets).set({ status: "read" }).where(and(eq(tickets.id, id), eq(tickets.status, "sent")));
}

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];
/**
 * The right to see the request, the change and its line in the audit log, all or nothing. The request is locked
 * first, so a message that makes it confidential cannot arrive between the check and the change.
 * False, and nothing changed, when this person may not see it.
 */
function changeTicket(viewer: Viewer, id: string, action: string, work: (tx: Tx) => Promise<unknown>): Promise<boolean> {
  // Read committed: the messages are read as they are once the lock is held.
  return db().transaction(async (tx) => {
    const [ticket] = await tx.select().from(tickets).where(eq(tickets.id, id)).limit(1).for("update");
    if (!(await visible(viewer, ticket, tx))) return false;
    await work(tx);
    await tx.insert(auditLog).values({ actorId: viewer.id, action, targetType: "ticket", targetId: id });
    return true;
  }, { isolationLevel: "read committed" });
}

export const setTeamStatus = (viewer: Viewer, id: string, status: TicketStatus) =>
  changeTicket(viewer, id, `ticket.${status}`, (tx) => tx.update(tickets).set({ status }).where(eq(tickets.id, id)));

export const addTeamReply = (viewer: Viewer, id: string, body: string) =>
  changeTicket(viewer, id, "ticket.answer", async (tx) => {
    await tx.insert(ticketMessages).values({ ticketId: id, fromTeam: true, authorId: viewer.id, body: hide("body", id, body) });
    await tx.update(tickets).set({ status: "answered" }).where(eq(tickets.id, id));
  });

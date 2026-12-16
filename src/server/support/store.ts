import "server-only";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { z } from "zod";
import type { newTicketSchema, Receipt, TicketKind, TicketStatus, TicketView } from "@/features/support/schema";
import type { AdminRole, Viewer } from "../auth/access";
import { newSessionToken, sha256 } from "../auth/codes";
import { db } from "../db/client";
import { ticketMessages, tickets } from "../db/schema";

/** Which team roles may read each kind. Harassment reports are restricted further than the rest. */
const READERS: Record<TicketKind, readonly AdminRole[]> = {
  help: ["support", "moderator"],
  obstacle: ["support", "moderator", "editor"],
  harassment: ["moderator"],
};
export const INBOX_ROLES: readonly AdminRole[] = ["support", "moderator", "editor"];
export const readableKinds = (viewer: Viewer) =>
  (Object.keys(READERS) as TicketKind[]).filter((k) => viewer.roles.some((r) => r === "super" || (READERS[k] as readonly string[]).includes(r)));

export async function createTicket(input: z.output<typeof newTicketSchema>): Promise<Receipt> {
  const token = newSessionToken();
  return db().transaction(async (tx) => {
    const [ticket] = await tx.insert(tickets).values({
      kind: input.kind,
      category: input.category,
      urgent: input.kind === "harassment" || input.category === "safety",
      senderName: input.name,
      contact: input.contact,
      lang: input.lang,
      accessTokenHash: sha256(token),
    }).$returningId();
    await tx.insert(ticketMessages).values({ ticketId: ticket.id, fromTeam: false, body: input.message });
    return { id: ticket.id, token };
  });
}

async function threads(ids: string[]) {
  const rows = ids.length
    ? await db().select().from(ticketMessages).where(inArray(ticketMessages.ticketId, ids)).orderBy(asc(ticketMessages.createdAt))
    : [];
  return (id: string) => rows.filter((m) => m.ticketId === id).map((m) => ({ fromTeam: m.fromTeam, body: m.body, at: m.createdAt.toISOString() }));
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
    await tx.insert(ticketMessages).values({ ticketId: ticket.id, fromTeam: false, body });
    await tx.update(tickets).set({ status: "sent" }).where(eq(tickets.id, ticket.id));
  });
  return true;
}

/* ───────── Team side. Callers check the session first; these filter by role. ───────── */

export async function inbox(viewer: Viewer, showClosed: boolean) {
  const kinds = readableKinds(viewer);
  if (!kinds.length) return [];
  return db().select().from(tickets)
    .where(and(inArray(tickets.kind, kinds), showClosed ? eq(tickets.status, "closed") : ne(tickets.status, "closed")))
    .orderBy(desc(tickets.urgent), asc(tickets.createdAt))
    .limit(200);
}

export async function ticketForTeam(viewer: Viewer, id: string) {
  const [ticket] = await db().select().from(tickets).where(eq(tickets.id, id)).limit(1);
  if (!ticket || !readableKinds(viewer).includes(ticket.kind)) return undefined;
  return { ...ticket, thread: (await threads([id]))(id) };
}

export async function setStatus(id: string, status: TicketStatus) {
  await db().update(tickets).set({ status }).where(eq(tickets.id, id));
}

export async function addTeamReply(ticketId: string, authorId: string, body: string) {
  await db().transaction(async (tx) => {
    await tx.insert(ticketMessages).values({ ticketId, fromTeam: true, authorId, body });
    await tx.update(tickets).set({ status: "answered" }).where(eq(tickets.id, ticketId));
  });
}

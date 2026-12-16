"use server";

import { headers } from "next/headers";
import { sha256 } from "@/server/auth/codes";
import { loginStore } from "@/server/auth/store";
import { addStudentReply, createTicket, ticketsFor } from "@/server/support/store";
import { newTicketSchema, receiptsSchema, replySchema, type Receipt, type TicketView } from "./schema";

/** Many students share one campus address, so the limit is per address and generous. */
const SENDS_PER_ADDRESS = 30;

async function allowSend() {
  const h = await headers();
  // The last entry is the one added by our own proxy; earlier ones can be forged by the client.
  const ip = h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";
  return loginStore.hit(sha256(`ticket:${ip}`), SENDS_PER_ADDRESS, new Date());
}

export async function sendTicket(input: unknown): Promise<{ ok: true; receipt: Receipt } | { ok: false; code: "validation" | "limit" }> {
  const parsed = newTicketSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "validation" };
  if (!(await allowSend())) return { ok: false, code: "limit" };
  return { ok: true, receipt: await createTicket(parsed.data) };
}

export async function myTickets(input: unknown): Promise<TicketView[]> {
  return ticketsFor(receiptsSchema.parse(input));
}

export async function replyToTicket(input: unknown): Promise<{ ok: true } | { ok: false; code: "validation" | "limit" | "unknown" }> {
  const parsed = replySchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "validation" };
  if (!(await allowSend())) return { ok: false, code: "limit" };
  const { message, ...receipt } = parsed.data;
  return (await addStudentReply(receipt, message)) ? { ok: true } : { ok: false, code: "unknown" };
}

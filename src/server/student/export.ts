import "server-only";
import type { Receipt } from "@/features/support/schema";
import { listMembers, type Member } from "@/server/desk/members";
import { ticketsFor } from "@/server/desk/store";
import { exportStudent } from "@/server/friends/store";
import { hasStore, store } from "@/server/rafiqi/store";

/**
 * A copy of what the server holds about the caller: what their receipts prove is theirs and, signed in, their record,
 * posts and replies, and everything Rafiqi kept. Never a password, a code or their hashes, nor what others wrote about them.
 */
export async function exportFor(student: Member | undefined, receipts: Receipt[]) {
  const requests = await ticketsFor(receipts, student?.id, Infinity);
  if (!student) return { signedIn: false, requests };
  const m = (await listMembers()).find((x) => x.id === student.id) ?? student;
  const account = { matricule: m.matricule, birthDate: m.birthDate, firstName: m.firstName, lastName: m.lastName, verifiedAt: m.verifiedAt, consents: m.consents };
  return { signedIn: true, account, requests, friendship: await exportStudent(m.id), rafiqi: await rafiqi(m.id) };
}

async function rafiqi(id: string) {
  if (!hasStore()) return undefined;
  const s = store();
  const conversations = [];
  for (const c of await s.conversations.list(id)) conversations.push({ ...c, messages: await s.conversations.read(id, c.id) });
  return { profile: await s.states.read(id), conversations, actions: await s.actions.list(id), usage: await s.usage.list(id) };
}

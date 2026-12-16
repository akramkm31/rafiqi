"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { publishOfferSchema } from "@/features/offers/schema";
import { MESSAGE_MAX } from "@/features/support/schema";
import { audit } from "@/server/audit";
import { createSession, destroySession } from "@/server/auth/session";
import { checkTeamCredentials } from "@/server/auth/team";
import { requireAccess } from "@/server/guard";
import { OFFER_ROLES, publishOffer, unpublishOffer } from "@/server/offers/store";
import { addTeamReply, INBOX_ROLES, setStatus, ticketForTeam } from "@/server/support/store";

/** A team session is short: it opens students' messages. */
const TEAM_SESSION_MS = 8 * 60 * 60_000;

const signInSchema = z.object({
  identifier: z.string().trim().min(4).max(32).transform((v) => v.toUpperCase()),
  code: z.string().trim().min(8).max(20),
  otp: z.string().transform((v) => v.replace(/\s/g, "")),
});

export async function teamSignIn(_previous: string | null, form: FormData): Promise<string | null> {
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Remplis les trois champs.";

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";
  const result = await checkTeamCredentials(parsed.data, ip);
  if (!result.ok) return result.code === "locked" ? "Trop d'essais. Réessaie dans 15 minutes." : "Identifiant ou code incorrect.";

  await createSession(result.userId, h.get("user-agent") ?? undefined, { secondFactor: true, lifetimeMs: TEAM_SESSION_MS });
  await audit({ actorId: result.userId, action: "team.login" });
  redirect("/equipe");
}

export async function teamSignOut() {
  await destroySession();
  redirect("/equipe/connexion");
}

/** Every action re-checks the session and the role: a server action can be called directly. */
async function openTicket(id: unknown) {
  const viewer = await requireAccess({ admin: INBOX_ROLES });
  const ticket = await ticketForTeam(viewer, z.uuid().parse(id));
  if (!ticket) throw new Error("Ticket not found, or not allowed for this role");
  return { viewer, ticket };
}

export async function answerTicket(form: FormData) {
  const { viewer, ticket } = await openTicket(form.get("id"));
  const message = z.string().trim().min(1).max(MESSAGE_MAX).parse(form.get("message"));
  await addTeamReply(ticket.id, viewer.id, message);
  await audit({ actorId: viewer.id, action: "ticket.answer", targetType: "ticket", targetId: ticket.id });
  revalidatePath(`/equipe/${ticket.id}`);
}

export async function closeTicket(form: FormData) {
  const { viewer, ticket } = await openTicket(form.get("id"));
  await setStatus(ticket.id, "closed");
  await audit({ actorId: viewer.id, action: "ticket.close", targetType: "ticket", targetId: ticket.id });
  redirect("/equipe");
}

export async function publishOfferAction(form: FormData) {
  const viewer = await requireAccess({ admin: OFFER_ROLES });
  const { checked, agreed, ...offer } = publishOfferSchema.parse(Object.fromEntries(form));
  if (!(await ticketForTeam(viewer, offer.ticketId))) throw new Error("Ticket not found, or not allowed for this role");
  await publishOffer(offer, viewer.id);
  await audit({ actorId: viewer.id, action: "offer.publish", targetType: "ticket", targetId: offer.ticketId, meta: { checked: checked === "on", providerAgreed: agreed === "on" } });
  revalidatePath(`/equipe/${offer.ticketId}`);
}

export async function unpublishOfferAction(form: FormData) {
  const viewer = await requireAccess({ admin: OFFER_ROLES });
  const { ticket } = await openTicket(form.get("id"));
  await unpublishOffer(ticket.id);
  await audit({ actorId: viewer.id, action: "offer.unpublish", targetType: "ticket", targetId: ticket.id });
  revalidatePath(`/equipe/${ticket.id}`);
}

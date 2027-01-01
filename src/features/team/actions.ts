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
import { addressFrom } from "@/server/http";
import { OFFER_ROLES, publishOffer, unpublishOffer } from "@/server/offers/store";
import { addTeamReply, INBOX_ROLES, setTeamStatus, ticketForTeam } from "@/server/support/store";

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
  const ip = addressFrom(h);
  let result: Awaited<ReturnType<typeof checkTeamCredentials>>;
  try {
    result = await checkTeamCredentials(parsed.data, ip);
  } catch (e) {
    console.error("team: the sign-in could not be checked", e);
    return "Connexion impossible pour le moment : le service ne répond pas. Réessaie plus tard.";
  }
  if (!result.ok) return result.code === "locked" ? "Trop d'essais. Réessaie dans 15 minutes." : "Identifiant ou code incorrect.";

  // Logged first: without a line in the log there is no session.
  await audit({ actorId: result.userId, action: "team.login" });
  await createSession(result.userId, h.get("user-agent") ?? undefined, { secondFactor: true, lifetimeMs: TEAM_SESSION_MS });
  redirect("/equipe");
}

export async function teamSignOut() {
  await destroySession();
  redirect("/equipe/connexion");
}

async function refuse(actorId: string, ticketId: string): Promise<never> {
  await audit({ actorId, action: "ticket.denied", targetType: "ticket", targetId: ticketId.slice(0, 64) });
  throw new Error("Ticket not found, or not allowed for this role");
}

/** Every action re-checks the session and the role: a server action can be called directly. */
const teamMember = () => requireAccess({ admin: INBOX_ROLES });

export async function answerTicket(form: FormData) {
  const viewer = await teamMember();
  const id = z.uuid().parse(form.get("id"));
  const message = z.string().trim().min(1).max(MESSAGE_MAX).parse(form.get("message"));
  if (!(await addTeamReply(viewer, id, message))) await refuse(viewer.id, id);
  revalidatePath(`/equipe/${id}`);
}

export async function closeTicket(form: FormData) {
  const viewer = await teamMember();
  const id = z.uuid().parse(form.get("id"));
  if (!(await setTeamStatus(viewer, id, "closed"))) await refuse(viewer.id, id);
  redirect("/equipe");
}

export async function publishOfferAction(form: FormData) {
  const viewer = await requireAccess({ admin: OFFER_ROLES });
  const { checked, agreed, ...offer } = publishOfferSchema.parse(Object.fromEntries(form));
  if (!(await ticketForTeam(viewer, offer.ticketId))) await refuse(viewer.id, offer.ticketId);
  await audit({ actorId: viewer.id, action: "offer.publish", targetType: "ticket", targetId: offer.ticketId, meta: { checked: checked === "on", providerAgreed: agreed === "on" } });
  await publishOffer(offer, viewer.id);
  revalidatePath(`/equipe/${offer.ticketId}`);
}

export async function unpublishOfferAction(form: FormData) {
  const viewer = await requireAccess({ admin: OFFER_ROLES });
  const id = z.uuid().parse(form.get("id"));
  if (!(await ticketForTeam(viewer, id))) await refuse(viewer.id, id);
  await audit({ actorId: viewer.id, action: "offer.unpublish", targetType: "ticket", targetId: id });
  await unpublishOffer(id);
  revalidatePath(`/equipe/${id}`);
}

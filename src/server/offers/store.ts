import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import type { z } from "zod";
import { OFFER_DAYS, type OfferCategory, type OfferView, type publishOfferSchema } from "@/features/offers/schema";
import type { AdminRole } from "../auth/access";
import { db } from "../db/client";
import { offers } from "../db/schema";

/** Same rule as /administration (desk/permissions.ts): only super administrators publish offers. */
export const OFFER_ROLES: readonly AdminRole[] = ["super"];

type Input = Omit<z.output<typeof publishOfferSchema>, "checked" | "agreed">;

/** Publishes the offer of a request, or replaces and renews the one already made from it. */
export async function publishOffer({ ticketId, ...input }: Input, publisherId: string, now = new Date()): Promise<void> {
  const values = {
    ...input,
    price: input.price ?? null,
    status: "published" as const,
    source: "Demande partenaire",
    verifiedAt: now,
    verifiedBy: publisherId,
    recheckAt: new Date(now.getTime() + OFFER_DAYS * 86_400_000),
  };
  await db().insert(offers).values({ ticketId, ...values }).onDuplicateKeyUpdate({ set: values });
}

export async function unpublishOffer(ticketId: string): Promise<void> {
  await db().update(offers).set({ status: "archived" }).where(eq(offers.ticketId, ticketId));
}

export async function offerForTicket(ticketId: string) {
  const [offer] = await db().select().from(offers).where(eq(offers.ticketId, ticketId)).limit(1);
  return offer;
}

/** Only checked offers whose check is still current. */
export async function publishedOffers(now = new Date()): Promise<OfferView[]> {
  const rows = await db().select().from(offers)
    .where(and(eq(offers.status, "published"), gt(offers.recheckAt, now)))
    .orderBy(desc(offers.verifiedAt))
    .limit(100);
  return rows.map((o) => ({
    id: o.id, category: o.category as OfferCategory, title: o.title, description: o.description, city: o.city,
    price: o.price ?? undefined, contact: o.contact, verifiedAt: o.verifiedAt!.toISOString(),
  }));
}

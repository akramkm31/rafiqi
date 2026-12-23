"use server";

import { currentStoredOffers } from "@/server/desk/offers";
import { publishedOffers } from "@/server/offers/store";
import type { OfferView } from "./schema";

/** Offers from the team inbox (/equipe). It needs the database, which is optional: without it the others still show. */
async function databaseOffers(): Promise<OfferView[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    return await publishedOffers();
  } catch (e) {
    console.error("offers: database unavailable:", e instanceof Error ? e.name : "error");
    return [];
  }
}

/** Public: what students and visitors see. */
export async function listOffers(): Promise<OfferView[]> {
  const [stored, inbox] = await Promise.all([currentStoredOffers(), databaseOffers()]);
  return [...stored, ...inbox].sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt)).slice(0, 100);
}

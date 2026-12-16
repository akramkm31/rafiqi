"use server";

import { publishedOffers } from "@/server/offers/store";
import type { OfferView } from "./schema";

/** Public: what students and visitors see. */
export async function listOffers(): Promise<OfferView[]> {
  return publishedOffers();
}

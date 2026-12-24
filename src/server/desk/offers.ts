import { randomUUID } from "node:crypto";
import { OFFER_DAYS, publishOfferSchema, type OfferView } from "@/features/offers/schema";
import { DeskError } from "@/server/desk/store";
import { createStore } from "@/server/storage/store";

/** Partner offers published from the administration. Same storage as the requests they come from. */
export interface StoredOffer extends OfferView { ticketId: string; recheckAt: string }

const store = createStore<{ offers: StoredOffer[] }>({ name: "offers", lists: ["offers"], bare: true, lock: "offers-lock" });

export const listStoredOffers = async (): Promise<readonly StoredOffer[]> => (await store.read()).offers;
const change = (fn: (all: StoredOffer[]) => void) => store.change((d) => fn(d.offers));

/** An offer nobody renewed is erased 90 days after it left the public list. */
export const expireOffers = (now = Date.now()) =>
  store.change((d) => { d.offers = d.offers.filter((o) => !(now - Date.parse(o.recheckAt) > 90 * 86_400_000)); });

/** Publishes the offer of a request, or replaces and renews the one already made from it. */
export async function publishStoredOffer(input: unknown, now = new Date()): Promise<void> {
  const parsed = publishOfferSchema.safeParse(input);
  if (!parsed.success) throw new DeskError("validation", 400);
  const { ticketId, category, title, description, city, price, contact } = parsed.data;
  await change((all) => {
    const i = all.findIndex((o) => o.ticketId === ticketId);
    const offer: StoredOffer = {
      id: i < 0 ? randomUUID() : all[i].id, ticketId, category, title, description, city, price, contact,
      verifiedAt: now.toISOString(), recheckAt: new Date(now.getTime() + OFFER_DAYS * 86_400_000).toISOString(),
    };
    if (i < 0) all.push(offer);
    else all[i] = offer;
  });
}

export function unpublishStoredOffer(ticketId: string): Promise<void> {
  return change((all) => {
    const i = all.findIndex((o) => o.ticketId === ticketId);
    if (i < 0) throw new DeskError("unknown", 404);
    all.splice(i, 1);
  });
}

/** What students see: only offers whose check is still current, newest first. */
export async function currentStoredOffers(now = new Date()): Promise<OfferView[]> {
  return (await listStoredOffers())
    .filter((o) => Date.parse(o.recheckAt) > now.getTime())
    .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt))
    .map(({ id, category, title, description, city, price, contact, verifiedAt }) => ({ id, category, title, description, city, price, contact, verifiedAt }));
}

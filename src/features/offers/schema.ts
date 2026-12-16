/** Shared by the team form, the student page and the database schema. */
import { z } from "zod";
import { OFFER_CATEGORIES } from "@/features/support/schema";

export type OfferCategory = (typeof OFFER_CATEGORIES)[number];

/** A published offer is shown for this long, then it must be checked again. */
export const OFFER_DAYS = 90;

export const publishOfferSchema = z.object({
  ticketId: z.uuid(),
  category: z.enum(OFFER_CATEGORIES),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1000),
  city: z.string().trim().min(2).max(60),
  price: z.string().trim().max(60).transform((v) => v || undefined),
  contact: z.string().trim().min(4).max(120),
  /** Both boxes must be ticked: nothing goes online unchecked or without the provider's agreement. */
  checked: z.literal("on"),
  agreed: z.literal("on"),
});

export interface OfferView {
  id: string;
  category: OfferCategory;
  title: string;
  description: string;
  city: string;
  price?: string;
  contact: string;
  verifiedAt: string;
}

/** A link that calls or writes, when the contact is plainly a phone number or an address. */
export function contactHref(contact: string): string | undefined {
  const value = contact.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  const phone = value.replace(/[\s.-]/g, "");
  return /^\+?\d{8,15}$/.test(phone) ? `tel:${phone}` : undefined;
}

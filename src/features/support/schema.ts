/** Shared by the screens, the server actions and the database schema. */
import { z } from "zod";

export const TICKET_KINDS = ["help", "obstacle", "harassment"] as const;
export const TICKET_STATUSES = ["sent", "read", "answered", "closed"] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const HELP_CATEGORIES = ["complaint", "procedure", "studies", "housing", "transport", "health", "safety", "account", "other"] as const;
/** Sent from /partenaires by people who are not students; the team answers them outside the app. */
/** What an offer is about; "offer" is anything else. */
export const OFFER_CATEGORIES = ["offer_restaurant", "offer_transport", "offer_housing", "offer"] as const;
export const PARTNER_CATEGORIES = ["student_search", ...OFFER_CATEGORIES] as const;
export const isPartnerRequest = (category: string) => (PARTNER_CATEGORIES as readonly string[]).includes(category);
export const OBSTACLE_CATEGORIES = ["lift", "works", "door", "other"] as const;

export const MESSAGE_MAX = 2000;
const message = z.string().trim().min(5).max(MESSAGE_MAX);
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
const base = { message, name: optional(80), contact: optional(120), lang: z.enum(["fr", "ar", "en"]) };

export const newTicketSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("help"), category: z.enum([...HELP_CATEGORIES, ...PARTNER_CATEGORIES]), ...base }),
  z.object({ kind: z.literal("obstacle"), category: z.enum(OBSTACLE_CATEGORIES), ...base }),
  z.object({ kind: z.literal("harassment"), category: z.literal("other"), ...base }),
]).refine((t) => !isPartnerRequest(t.category) || (t.name && t.contact), "A partner request needs a name and a contact");
export type NewTicket = z.input<typeof newTicketSchema>;

export const receiptSchema = z.object({ id: z.uuid(), token: z.string().min(20).max(100) });
export type Receipt = z.infer<typeof receiptSchema>;
export const receiptsSchema = z.array(receiptSchema).max(50);
/** Without a token the request must belong to the signed-in student. */
export const replySchema = receiptSchema.partial({ token: true }).extend({ message: z.string().trim().min(1).max(MESSAGE_MAX) });

export interface TicketView {
  id: string;
  kind: TicketKind;
  category: string;
  status: TicketStatus;
  createdAt: string;
  thread: { fromTeam: boolean; body: string; at: string }[];
}

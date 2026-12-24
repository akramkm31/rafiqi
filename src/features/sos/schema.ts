/** Shared by the SOS screen, its API and the administration. */
import { z } from "zod";

export const sosSchema = z.object({
  /** Somewhere to call back is what makes an alert useful. */
  phone: z.string().trim().regex(/^\+?[\d\s().-]{8,25}$/),
  message: z.string().trim().max(500).optional(),
  position: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).optional(),
  lang: z.enum(["fr", "ar", "en"]),
});
export type SosInput = z.input<typeof sosSchema>;

/**
 * failed: nobody was told. transmitted: the on-call chat accepted the alert, nobody has answered yet.
 * unanswered: still nobody after the escalation. acknowledged: a named person of the team took it. closed: done.
 */
export type SosStatus = "failed" | "transmitted" | "unanswered" | "acknowledged" | "closed";
export interface SosView { status: SosStatus; transmittedAt?: string; acknowledgedAt?: string; escalated: boolean }
/** `enabled`: a real team is on call. `open`: it is on call right now. */
export interface SosService { enabled: boolean; open: boolean; days: number[]; from: string; to: string }

/**
 * Who may do what, for both administrations (/administration and /equipe). Pure functions.
 * Everything not listed here is refused.
 */
import { isPartnerRequest, type TicketKind } from "@/features/support/schema";
import { isReport, isSensitive } from "@/features/assistant/sensitive";

export const DESK_ROLES = ["super_admin", "moderator", "support"] as const;
export type DeskRole = (typeof DESK_ROLES)[number];

export const PERMISSIONS = [
  "tickets.read", // ordinary requests: read, answer, change status
  "tickets.confidential", // harassment, discrimination, health, safety
  "publications.moderate",
  "members.manage",
  "announcements.manage",
  "offers.manage",
  "records.delete", // anything that cannot be undone
  "audit.read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const GRANTS: Record<DeskRole, readonly Permission[]> = {
  super_admin: PERMISSIONS,
  moderator: ["tickets.read", "tickets.confidential", "publications.moderate"],
  support: ["tickets.read"],
};

export const isDeskRole = (v: unknown): v is DeskRole => (DESK_ROLES as readonly unknown[]).includes(v);
export const permissionsOf = (role: unknown): readonly Permission[] => (isDeskRole(role) ? GRANTS[role] : []);
export const can = (role: unknown, permission: Permission) => permissionsOf(role).includes(permission);

export interface Classifiable {
  kind: TicketKind;
  category: string;
  thread: readonly { fromTeam: boolean; body: string }[];
}

/**
 * A student can write about harassment or their health in any form, so the words count too, not only
 * the form and category chosen. Obstacle reports and partners' offers naturally mention wheelchairs or
 * hospitals: for those, only words about violence or discrimination count.
 */
export function isConfidential({ kind, category, thread }: Classifiable) {
  if (kind === "harassment" || category === "health" || category === "safety") return true;
  const matches = kind === "help" && !isPartnerRequest(category) ? isSensitive : isReport;
  return thread.some((m) => !m.fromTeam && matches(m.body));
}

export const canSeeTicket = (role: unknown, ticket: Classifiable) =>
  can(role, "tickets.read") && (can(role, "tickets.confidential") || !isConfidential(ticket));

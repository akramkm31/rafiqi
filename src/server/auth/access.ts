/** Who may do what. Pure functions, shared by the guard, the schema and the tests. */
export const ACCOUNT_STATUSES = ["unverified", "pending", "verified", "refused"] as const;
export const ADMIN_ROLES = ["verifier", "editor", "moderator", "support", "super"] as const;
export const ROLES = ["companion", ...ADMIN_ROLES] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export type Role = (typeof ROLES)[number];
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface Viewer {
  id: string;
  status: AccountStatus;
  roles: readonly Role[];
  secondFactor: boolean;
}

/** N = "signed_in", E = "verified", C = "companion", A = { admin: [...] } */
export type Level = "signed_in" | "verified" | "companion" | { admin: readonly AdminRole[] };
export type Decision = "ok" | "login" | "verify" | "forbidden";

export function decide(viewer: Viewer | null, level: Level): Decision {
  if (!viewer) return "login";
  if (level === "signed_in") return "ok";
  if (typeof level === "object") {
    const allowed = viewer.roles.some((r) => r === "super" || (level.admin as readonly Role[]).includes(r));
    return allowed && viewer.secondFactor ? "ok" : "forbidden";
  }
  if (viewer.status !== "verified") return "verify";
  if (level === "companion") return viewer.roles.includes("companion") ? "ok" : "forbidden";
  return "ok";
}

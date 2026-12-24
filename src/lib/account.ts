import { prepareStorage, readKept, writeKept } from "@/lib/keep";

/**
 * What the person typed or scanned about themselves, on this device.
 * status:
 *  - verified   → a person of the team checked the card. Only ever said by the server (GET /api/members), never stored
 *  - pending    → a card was read here, or the server knows the student but the card is not checked yet
 *  - unverified → created with the form, no card
 *  - visitor    → no account, limited access
 * The status opens nothing by itself: what needs a real student is checked by the server on each request.
 */
export type AccountStatus = "verified" | "pending" | "unverified" | "visitor";

export interface Account {
  status: AccountStatus;
  lastName?: string;
  firstName?: string;
  matricule?: string;
  email?: string;
  birthDate?: string;
  university?: string;
  field?: string;
  level?: string;
  lastNameAr?: string;
  firstNameAr?: string;
  branch?: string;
  cardHost?: string;
  createdAt: string;
}

export const ACCOUNT_KEY = "rafiqi.account.v1";

const safe = <T,>(fn: () => T): T | undefined => {
  try { return fn(); } catch { return undefined; }
};

/**
 * What may be written or read back. The place of birth is never kept. "verified" in storage proves nothing, anyone
 * can type it there: it becomes "pending" both ways.
 */
function honest(a: Account & { birthPlace?: unknown; verifiedAt?: unknown; reviewNote?: unknown }): Account {
  const kept = { ...a };
  delete kept.birthPlace;
  delete kept.verifiedAt;
  delete kept.reviewNote;
  if (kept.status === "verified") kept.status = "pending";
  return kept;
}

export function loadAccount(): Account | undefined {
  if (typeof window === "undefined") return undefined;
  prepareStorage();
  return safe(() => {
    const raw = readKept(ACCOUNT_KEY);
    if (!raw) return undefined;
    const account = honest(JSON.parse(raw) as Account);
    if (JSON.stringify(account) !== raw) saveAccount(account);
    return account;
  });
}

export const saveAccount = (a: Account) => writeKept(ACCOUNT_KEY, JSON.stringify(honest(a)));

export const displayName = (a?: Account) => [a?.firstName, a?.lastName].filter(Boolean).join(" ");

/** A student number as stored and compared: Latin digits, no spaces or direction marks, upper case. */
export const normalizeMatricule = (s: string) =>
  s.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/[\s\u200e\u200f]/g, "").toUpperCase();

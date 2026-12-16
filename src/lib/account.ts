/**
 * Local account for this version (no backend, no password, e-mail not verified).
 * status:
 *  - verified   → the university confirmed the card (see cardVerify.ts)
 *  - pending    → a card QR was read, university confirmation not available / not received yet
 *  - unverified → created with the form, no card
 *  - visitor    → no account, limited access (kept for this tab only)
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
  verifiedAt?: string;
  /** Reviewer note (e.g. refusal reason). */
  reviewNote?: string;
  createdAt: string;
}

export const ACCOUNT_KEY = "rafiqi.account.v1";

const safe = <T,>(fn: () => T): T | undefined => {
  try { return fn(); } catch { return undefined; }
};

/** The place of birth is never kept: drop it from older accounts and from anything a verifier sends back. */
function withoutBirthPlace(a: Account & { birthPlace?: unknown }): Account {
  const kept = { ...a };
  delete kept.birthPlace;
  return kept;
}

export function loadAccount(): Account | undefined {
  if (typeof window === "undefined") return undefined;
  return safe(() => {
    const raw = localStorage.getItem(ACCOUNT_KEY) ?? sessionStorage.getItem(ACCOUNT_KEY);
    if (!raw) return undefined;
    const stored = JSON.parse(raw) as Account;
    const account = withoutBirthPlace(stored);
    if ("birthPlace" in stored) saveAccount(account);
    return account;
  });
}

export function saveAccount(a: Account) {
  safe(() => {
    const raw = JSON.stringify(withoutBirthPlace(a));
    if (a.status === "visitor") { sessionStorage.setItem(ACCOUNT_KEY, raw); localStorage.removeItem(ACCOUNT_KEY); }
    else {
      localStorage.setItem(ACCOUNT_KEY, raw);
      sessionStorage.removeItem(ACCOUNT_KEY);
      // With an account the session lasts until logout, including what was filled in before signing up.
      for (const k of ["rafiqi.flow.v1", "rafiqi.dash.v1", "rafiqi.hub.v1", "rafiqi.tools.v1"]) {
        const v = sessionStorage.getItem(k);
        if (v !== null) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
      }
    }
  });
}

export const displayName = (a?: Account) => [a?.firstName, a?.lastName].filter(Boolean).join(" ");

/** A student number as stored and compared: Latin digits, no spaces or direction marks, upper case. */
export const normalizeMatricule = (s: string) =>
  s.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/[\s\u200e\u200f]/g, "").toUpperCase();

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

export function loadAccount(): Account | undefined {
  if (typeof window === "undefined") return undefined;
  return safe(() => {
    const raw = localStorage.getItem(ACCOUNT_KEY) ?? sessionStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as Account) : undefined;
  });
}

export function saveAccount(a: Account) {
  safe(() => {
    const raw = JSON.stringify(a);
    if (a.status === "visitor") { sessionStorage.setItem(ACCOUNT_KEY, raw); localStorage.removeItem(ACCOUNT_KEY); }
    else { localStorage.setItem(ACCOUNT_KEY, raw); sessionStorage.removeItem(ACCOUNT_KEY); }
  });
}

export const displayName = (a?: Account) => [a?.firstName, a?.lastName].filter(Boolean).join(" ");

/**
 * Logging out on a device with no server accounts: everything that belongs to the person is moved
 * into a "saved account" on this device, and moved back when they log in again.
 */
const VAULT_KEY = "rafiqi.saved.v1";
/** Belongs to the device, not to whoever is logged in. */
const DEVICE_KEYS = new Set([VAULT_KEY, "rafiqi.lang", "rafiqi.prefs.v1"]);
const ACCOUNT = "rafiqi.account.v1";
const FLOW = "rafiqi.flow.v1";

export interface SavedAccount {
  id: string;
  name: string;
  matricule?: string;
  birthDate?: string;
  data: Record<string, string>;
}

const parse = (raw: string | null | undefined): Record<string, unknown> | undefined => {
  try { return raw ? (JSON.parse(raw) as Record<string, unknown>) : undefined; } catch { return undefined; }
};
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const userKeys = (s: Storage) => Object.keys(s).filter((k) => k.startsWith("rafiqi.") && !DEVICE_KEYS.has(k));

export function savedAccounts(): SavedAccount[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(VAULT_KEY) ?? "[]");
    return Array.isArray(v) ? (v as SavedAccount[]).filter((a) => a && typeof a.id === "string" && typeof a.data === "object") : [];
  } catch {
    return [];
  }
}

/** Puts the current person aside and empties the session. False when the device refused to store them: nothing is removed then. */
export function logout(): boolean {
  try {
    const data: Record<string, string> = {};
    for (const s of [sessionStorage, localStorage]) for (const k of userKeys(s)) data[k] = s.getItem(k)!;
    const account = parse(data[ACCOUNT]);
    const profile = parse(data[FLOW])?.profile as Record<string, unknown> | undefined;
    if ((account && account.status !== "visitor") || profile) {
      const name = [str(account?.firstName), str(account?.lastName)].filter(Boolean).join(" ") || str(profile?.name) || "My Rafiqi";
      const entry: SavedAccount = { id: crypto.randomUUID?.() ?? String(Date.now()), name, matricule: str(account?.matricule), birthDate: str(account?.birthDate), data };
      localStorage.setItem(VAULT_KEY, JSON.stringify([entry, ...savedAccounts()]));
    }
    for (const s of [sessionStorage, localStorage]) for (const k of userKeys(s)) s.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

/** Logs a saved person back in. Whoever is logged in right now is put aside first. */
export function resume(id: string): boolean {
  const entry = savedAccounts().find((a) => a.id === id);
  if (!entry || !logout()) return false;
  try {
    for (const [k, v] of Object.entries(entry.data)) localStorage.setItem(k, v);
    forget(id);
    return true;
  } catch {
    return false;
  }
}

export function forget(id: string) {
  localStorage.setItem(VAULT_KEY, JSON.stringify(savedAccounts().filter((a) => a.id !== id)));
}

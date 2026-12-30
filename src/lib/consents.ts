/**
 * Every optional use of personal data, in one place. All are off until the person says yes, each one apart.
 * The browser checks before collecting or keeping; the server checks again before it does anything
 * (server/members/consent.ts), so a direct call to the API without the consent is refused too.
 */
export const PURPOSES = ["save", "identity", "disability", "health", "location", "assistant", "revision_ai", "rafiqi_personnalisation", "rafiqi_voix", "rafiqi_gps"] as const;
export type Purpose = (typeof PURPOSES)[number];
/** Change it with the consent texts: an older yes is then asked again. */
export const POLICY_VERSION = "2026-12";

/** The proof kept: the answer, when, and which text it answered. Nothing else. */
export interface Choice { granted: boolean; at: string; v: string }
export type Choices = Partial<Record<Purpose, Choice>>;
interface Stored { choices: Choices; synced: boolean }

export const CONSENT_KEY = "rafiqi.consents.v1";
const EVENT = "rafiqi-consents";
const NONE: Stored = { choices: {}, synced: true };

const browser = () => typeof window !== "undefined";
const attempt = <T,>(fn: () => T): T | undefined => { try { return fn(); } catch { return undefined; } };

let cache: { raw: string; value: Stored } | undefined;
function read(): Stored {
  if (!browser()) return NONE;
  const raw = attempt(() => sessionStorage.getItem(CONSENT_KEY) ?? localStorage.getItem(CONSENT_KEY)) ?? "";
  if (cache?.raw !== raw) cache = { raw, value: { ...NONE, ...(attempt(() => JSON.parse(raw) as Partial<Stored>) ?? {}) } };
  return cache.value;
}

export const isGranted = (choices: Choices | undefined, p: Purpose) => choices?.[p]?.granted === true && choices[p]!.v === POLICY_VERSION;
export const choices = (): Choices => read().choices;
export const allows = (p: Purpose) => isGranted(read().choices, p);
export const answered = (p: Purpose) => read().choices[p]?.v === POLICY_VERSION;

function write(next: Stored) {
  const raw = JSON.stringify(next);
  // The answers themselves outlive the tab only for someone who agreed to keep things on this device.
  const keep = isGranted(next.choices, "save");
  attempt(() => (keep ? localStorage : sessionStorage).setItem(CONSENT_KEY, raw));
  attempt(() => (keep ? sessionStorage : localStorage).removeItem(CONSENT_KEY));
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeConsents(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

/** Sends the current answers to the server. False when it could not be told: it then keeps what it knew before. */
export async function syncConsents(): Promise<boolean> {
  const sent = read().choices;
  const granted = PURPOSES.filter((p) => isGranted(sent, p));
  try {
    const res = await fetch("/api/consents", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ v: POLICY_VERSION, granted, refused: PURPOSES.filter((p) => sent[p]?.granted === false) }), signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`consents ${res.status}`);
    // Only if nothing changed meanwhile.
    if (read().choices === sent) write({ choices: sent, synced: true });
    return true;
  } catch (e) {
    console.error("consents: the server could not be told", e);
    return false;
  }
}
export const needsSync = () => !read().synced;

/** Records the answer on this device at once. Callers use `setConsent` (lib/keep.ts), which also moves or erases the data. */
export function recordChoice(p: Purpose, granted: boolean, at = new Date().toISOString()) {
  write({ choices: { ...read().choices, [p]: { granted, at, v: POLICY_VERSION } }, synced: false });
}

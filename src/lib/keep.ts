import { allows, CONSENT_KEY, recordChoice, syncConsents, type Purpose } from "@/lib/consents";

/**
 * The only door to browser storage for anything about a person. Without the "save" consent a value lives in
 * sessionStorage: gone with the tab. With it, in localStorage. A value about disability, health or the home address
 * also needs its own consent to stay.
 */
export const LANG_KEY = "rafiqi.lang";
export const SIGNED_OUT_KEY = "rafiqi.signedout";
const ACCOUNT = "rafiqi.account.v1", FLOW = "rafiqi.flow.v1", TOOLS = "rafiqi.tools.v1", DEMO = "rafiqi.demo.v1";
/** Not about a person: the language of the device, the answers themselves, and a sign-out still to finish. */
const ASIDE = "rafiqi.aside.v1", ASIDE_DAYS = 30;
const NOT_PERSONAL = new Set([LANG_KEY, CONSENT_KEY, SIGNED_OUT_KEY, ASIDE]);
/** Written by older versions. Whole profiles anyone could reopen, or a "verified" business account: erased on sight. */
const RETIRED = ["rafiqi.saved.v1"];

const NEEDS: Record<string, Purpose[]> = {
  "rafiqi.tools.disability.v1": ["disability"],
  "rafiqi.tools.health.v1": ["health"],
  "rafiqi.safety.v1": ["location"],
};
/** Data of a purpose with its own storage: erased as soon as that consent is withdrawn. */
const OWN_KEYS: Partial<Record<Purpose, string[]>> = {
  disability: ["rafiqi.tools.disability.v1"], health: ["rafiqi.tools.health.v1"], location: ["rafiqi.safety.v1"], identity: [ACCOUNT],
};
/** The home address and the person to call are asked again after six months. */
export const SAFETY_DAYS = 180;

const attempt = <T,>(fn: () => T): T | undefined => { try { return fn(); } catch { return undefined; } };
const parse = (raw: string | null | undefined) => attempt(() => JSON.parse(raw ?? "null") as Record<string, unknown> | null) ?? undefined;
const personalKeys = (s: Storage) => Object.keys(s).filter((k) => k.startsWith("rafiqi.") && !NOT_PERSONAL.has(k));

const needsOf = (key: string, raw: string): Purpose[] => (key === ACCOUNT && /"(?:lastName|firstName|matricule|birthDate)":/.test(raw) ? ["identity"] : NEEDS[key] ?? []);
export const mayKeep = (key: string, raw = "") => allows("save") && needsOf(key, raw).every(allows);

/** Which consent an accessibility answer needs. "none" and "private" say nothing about the person. */
export const accessPurpose = (id: string): Purpose | undefined =>
  id === "none" || id === "private" ? undefined : id === "health" || id === "chronic" ? "health" : "disability";

/** The profile without the answers whose own consent is missing. The conversation can hold them too. */
export function withoutRefused(raw: string): string {
  const flow = parse(raw);
  const profile = flow?.profile as { access?: unknown; accessPrefs?: unknown } | undefined;
  const access = Array.isArray(profile?.access) ? (profile.access as string[]) : [];
  const refused = access.some((id) => { const p = accessPurpose(id); return p && !allows(p); });
  if (!flow || !profile || !refused) return raw;
  return JSON.stringify({ ...flow, messages: [], past: [], profile: { ...profile, access: access.filter((id) => { const p = accessPurpose(id); return !p || allows(p); }), accessPrefs: [] } });
}

/** False when the browser refused to write. */
export function writeKept(key: string, raw: string): boolean {
  return attempt(() => {
    if (!mayKeep(key, raw)) {
      sessionStorage.setItem(key, raw);
      localStorage.removeItem(key);
      return true;
    }
    const safe = key === FLOW ? withoutRefused(raw) : raw;
    localStorage.setItem(key, safe);
    // Something had to be left out: the whole of it stays for this tab.
    if (safe === raw) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, raw);
    return true;
  }) ?? false;
}

/** This tab first: it holds the most complete copy. */
export const readKept = (key: string): string | null =>
  typeof window === "undefined" ? null : attempt(() => sessionStorage.getItem(key) ?? localStorage.getItem(key)) ?? null;

export const removeKept = (key: string) => {
  attempt(() => sessionStorage.removeItem(key));
  attempt(() => localStorage.removeItem(key));
};

/** Puts every value where the current answers say it belongs. */
function settle() {
  const keys = attempt(() => new Set([...personalKeys(localStorage), ...personalKeys(sessionStorage)])) ?? new Set<string>();
  for (const key of keys) {
    const raw = readKept(key);
    if (raw !== null) writeKept(key, raw);
  }
}

/** Older versions kept everything together: health and disability answers, the address, a copy of the position. */
function splitOldData() {
  const tools = parse(readKept(TOOLS));
  if (tools && ["needs", "accommodation", "disability.file"].some((k) => k in tools)) {
    const { needs, accommodation, "disability.file": file, ...rest } = tools;
    writeKept("rafiqi.tools.disability.v1", JSON.stringify({ ...parse(readKept("rafiqi.tools.disability.v1")), needs, accommodation, "disability.file": file }));
    writeKept(TOOLS, JSON.stringify(rest));
  }
  const demo = parse(readKept(DEMO));
  if (demo && Object.keys(demo).some((k) => k !== "rafiq")) {
    const safety = demo.safety as Record<string, unknown> | undefined;
    if (safety && Object.keys(safety).length) writeKept("rafiqi.safety.v1", JSON.stringify({ ...safety, savedAt: new Date().toISOString() }));
    writeKept(DEMO, JSON.stringify({ rafiq: demo.rafiq })); // drops old help tickets and any position in them
  }
}

let ready = false;
/** Run once per page, before anything is read: brings the storage in line with the answers. */
export function prepareStorage() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  for (const k of RETIRED) removeKept(k);
  // A yes given to an older version, in so many words, still counts for saving. Having an account never did.
  if (!attempt(() => localStorage.getItem(CONSENT_KEY) ?? sessionStorage.getItem(CONSENT_KEY))) {
    const profile = parse(attempt(() => localStorage.getItem(FLOW)))?.profile as { consent?: unknown } | undefined;
    if (profile?.consent === true) recordChoice("save", true);
  }
  splitOldData();
  settle();
  const saved = parse(readKept("rafiqi.safety.v1"))?.savedAt;
  if (typeof saved === "string" && !(Date.now() - Date.parse(saved) < SAFETY_DAYS * 86_400_000)) removeKept("rafiqi.safety.v1");
}

/**
 * The one way to answer. It takes effect here at once, whatever the network: on a refusal the data of that purpose
 * is erased. Resolves to whether the server knows.
 */
export function setConsent(p: Purpose, granted: boolean): Promise<boolean> {
  recordChoice(p, granted);
  if (!granted) {
    for (const key of OWN_KEYS[p] ?? []) removeKept(key);
    if (p === "disability" || p === "health") forgetAccess();
  }
  settle();
  return syncConsents();
}

function forgetAccess() {
  const raw = readKept(FLOW);
  if (raw) { removeKept(FLOW); writeKept(FLOW, withoutRefused(raw)); }
}

/**
 * The session ended without a sign-out (new password, cookies erased): the data leaves the screen but is not lost. Only
 * `takeBack`, after the server recognised the same student, puts it in place again. Another sign-in erases it.
 */
export function putAside(owner: string) {
  const grab = (s: Storage) => Object.fromEntries([...personalKeys(s), CONSENT_KEY].flatMap((k) => { const v = s.getItem(k); return v === null ? [] : [[k, v]]; }));
  const local = attempt(() => grab(localStorage)) ?? {}, tab = attempt(() => grab(sessionStorage)) ?? {};
  wipeDevice();
  // What the student did not agree to keep stays in this tab only.
  attempt(() => sessionStorage.setItem(ASIDE, JSON.stringify({ owner, at: Date.now(), data: tab })));
  if (Object.keys(local).length) attempt(() => localStorage.setItem(ASIDE, JSON.stringify({ owner, at: Date.now(), data: local })));
}

export function takeBack(owner: string): boolean {
  let found = false;
  const all = [() => localStorage, () => sessionStorage].map((s) => ({ s, kept: parse(attempt(() => s().getItem(ASIDE))) }));
  if (!all.some(({ kept }) => kept?.owner === owner && Date.now() - Number(kept.at) < ASIDE_DAYS * 86_400_000)) { for (const { s } of all) attempt(() => s().removeItem(ASIDE)); return false; }
  wipeDevice();
  for (const { s, kept } of all) {
    if (kept?.owner !== owner) continue;
    for (const [k, v] of Object.entries(kept.data as Record<string, string>)) attempt(() => s().setItem(k, v));
    found = true;
  }
  return found;
}

/** Everything about the person on this device: storage, and pages an old version saved for offline use. */
export function wipeDevice() {
  for (const s of [() => localStorage, () => sessionStorage]) attempt(() => { for (const k of [...personalKeys(s()), CONSENT_KEY, ASIDE]) s().removeItem(k); });
  if (typeof caches !== "undefined") void caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {});
}

/** "Export my data": the same keys, readable. */
export function exportDevice(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const s of [() => localStorage, () => sessionStorage]) attempt(() => {
    for (const k of [...personalKeys(s()), CONSENT_KEY]) { const raw = s().getItem(k); if (raw !== null) out[k] = attempt(() => JSON.parse(raw) as unknown) ?? raw; }
  });
  return out;
}

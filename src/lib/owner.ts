import { loadAccount, normalizeMatricule, saveAccount } from "@/lib/account";
import { choices, recordChoice, syncConsents } from "@/lib/consents";
import { putAside, readKept, takeBack, wipeDevice, writeKept } from "@/lib/keep";
import type { ServerMember } from "@/lib/session";

/**
 * What is on this device belongs to one student. The server's random number for the account is kept next to the data:
 * it says whose it is without naming anyone, so it works even when the student refused to keep their identity here.
 */
const OWNER = "rafiqi.owner.v1", FILM = "rafiqi.film.v1", PREFS = "rafiqi.prefs.v1";

/** True: theirs. False: someone else's. Undefined: nothing here says. */
function isTheirs(m: ServerMember): boolean | undefined {
  const mark = readKept(OWNER);
  if (mark) return mark === m.id;
  const number = loadAccount()?.matricule;
  return number ? normalizeMatricule(number) === m.matricule : undefined;
}

const own = (m: ServerMember) => {
  writeKept(OWNER, m.id);
  if (normalizeMatricule(loadAccount()?.matricule ?? "") !== m.matricule) saveAccount({ ...m, createdAt: new Date().toISOString() });
};

/** How the screen looks says nothing about a person: it stays when the data found here had no known owner. */
function wipeButLook() {
  let look: unknown;
  try { look = (JSON.parse(readKept(FILM) ?? "{}") as { look?: unknown }).look; } catch { /* unreadable: nothing to keep */ }
  const prefs = readKept(PREFS);
  wipeDevice();
  if (look) writeKept(FILM, JSON.stringify({ look }));
  if (prefs) writeKept(PREFS, prefs);
}

/** After a sign-in: the device starts from nothing, unless what it holds is certainly this student's. */
export async function startAs(m: ServerMember) {
  const back = takeBack(m.id);
  const theirs = back || isTheirs(m);
  if (!theirs) {
    if (theirs === false) wipeDevice(); else wipeButLook();
  }
  own(m);
  announce();
  // The server forgets the former answers too, or learns again the ones of the student who came back.
  await syncConsents();
}

/** The dashboard asked the server who is signed in. "reload": what is on screen was someone else's, and is gone. */
export function checkOwner(m: ServerMember | undefined): "ok" | "reload" | "out" {
  if (!m) {
    if (!readKept(OWNER)) return "ok";
    putAside(readKept(OWNER)!);
    return "out";
  }
  const theirs = isTheirs(m);
  if (theirs === false) wipeDevice();
  own(m);
  return theirs === false ? "reload" : "ok";
}

/** A new account, or a visit without one, on a device that holds the data of a student. */
export function startNew(matricule?: string) {
  const here = loadAccount();
  const same = !!matricule && normalizeMatricule(here?.matricule ?? "") === normalizeMatricule(matricule);
  if (same || !(readKept(OWNER) || (here && here.status !== "visitor"))) return;
  const identity = choices().identity; // the one answer the new person has just given
  wipeDevice();
  if (identity) recordChoice("identity", identity.granted, identity.at);
  void syncConsents();
}

/* ───────── The other tabs ───────── */

let channel: BroadcastChannel | undefined;
const line = () => (typeof BroadcastChannel === "undefined" || typeof document === "undefined" ? undefined : (channel ??= new BroadcastChannel("rafiqi")));

/** Someone signed in or out here: the tabs left open on the former student close. */
export const announce = () => { line()?.postMessage("changed"); };

/** For every page that shows personal data. Also covers the browser's back button after a sign-out. */
export function watchOwner() {
  const leave = () => { try { sessionStorage.clear(); } catch { /* blocked */ } window.location.replace("/connexion"); };
  const shown = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
  line()?.addEventListener("message", leave);
  window.addEventListener("pageshow", shown);
  return () => { line()?.removeEventListener("message", leave); window.removeEventListener("pageshow", shown); };
}

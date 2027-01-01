import { SIGNED_OUT_KEY, wipeDevice } from "@/lib/keep";
import { announce } from "@/lib/owner";

/**
 * Signing out: the server ends the session first, then this device forgets the person. Nothing is put aside to be
 * reopened: coming back takes the student number and the password.
 */
const attempt = <T,>(fn: () => T): T | undefined => { try { return fn(); } catch { return undefined; } };

/** True once the server says the session is over (or that there was none). */
export async function endServerSession(): Promise<boolean> {
  try {
    const res = await fetch("/api/members", { method: "DELETE", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`sign-out ${res.status}`);
    attempt(() => localStorage.removeItem(SIGNED_OUT_KEY));
    return true;
  } catch (e) {
    console.error("session: server sign-out failed", e);
    // The page cannot delete the cookie itself. This mark keeps the profile closed and is retried on every page.
    attempt(() => localStorage.setItem(SIGNED_OUT_KEY, "1"));
    return false;
  }
}

export const signOutPending = () => attempt(() => localStorage.getItem(SIGNED_OUT_KEY)) === "1";
/** After a new sign-in: the old session was replaced. */
export const signedInAgain = () => { attempt(() => localStorage.removeItem(SIGNED_OUT_KEY)); };

/** The device is emptied even when the server cannot be reached. False: the session may still be open there. */
export async function logout(): Promise<boolean> {
  const closed = await endServerSession();
  wipeDevice();
  announce();
  return closed;
}

export interface ServerMember { id: string; matricule: string; firstName?: string; lastName?: string; status: "verified" | "pending" }

/** Who the server says is signed in. Undefined: nobody. Throws when it cannot be asked. */
export async function currentMember(): Promise<ServerMember | undefined> {
  if (signOutPending() && !(await endServerSession())) return undefined;
  const res = await fetch("/api/members", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (res.status === 401) return undefined;
  if (!res.ok) throw new Error(`members ${res.status}`);
  return ((await res.json()) as { member: ServerMember }).member;
}

export type EraseResult = "done" | "password" | "session" | "limit" | "network";
/**
 * Erases what the person sent, and their account when asked. The device keeps its tokens until the server confirms:
 * without them nothing could be erased any more.
 */
export async function eraseEverything(input: { account: boolean; password?: string; receipts: { id: string; token: string }[]; posts: { id: string; token: string }[] }): Promise<EraseResult> {
  try {
    const res = await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "erase", ...input }), signal: AbortSignal.timeout(20_000) });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (res.ok && body?.ok === true) { wipeDevice(); announce(); return "done"; }
    if (res.status === 429) return "limit";
    if (body?.error === "password") return "password";
    if (res.status === 401) return "session";
    throw new Error(`erase ${res.status}`);
  } catch (e) {
    console.error("account: could not erase", e);
    return "network";
  }
}

import "server-only";
import { hashCode, sha256, verifyCode } from "./codes";
import { IP_LIMIT, PAIR_LIMIT } from "./lockout";

export interface LoginUser { id: string; birthDate: string | null; activationCodeHash: string | null; suspendedAt: Date | null }

export interface LoginStore {
  /** Atomically counts one try. False means the key is locked. */
  hit(key: string, limit: number, now: Date): Promise<boolean>;
  release(key: string, limit: number): Promise<void>;
  clear(key: string): Promise<void>;
  findByMatricule(matricule: string): Promise<LoginUser | undefined>;
}

export interface Credentials { matricule: string; birthDate: string; code: string }
export type LoginResult = { ok: true; userId: string } | { ok: false; code: "invalid" | "locked" };

// Compared against when there is no account, so both cases take the same time.
const decoy = hashCode("no-such-account");

export async function checkCredentials(store: LoginStore, input: Credentials, ip: string, now = new Date()): Promise<LoginResult> {
  const ipKey = sha256(`ip:${ip}`);
  const pairKey = sha256(`pair:${ip}:${input.matricule}`);
  if (!(await store.hit(ipKey, IP_LIMIT, now)) || !(await store.hit(pairKey, PAIR_LIMIT, now))) return { ok: false, code: "locked" };

  const user = await store.findByMatricule(input.matricule);
  const codeMatches = await verifyCode(input.code, user?.activationCodeHash ?? (await decoy));
  if (!user?.activationCodeHash || !codeMatches || user.birthDate !== input.birthDate || user.suspendedAt) return { ok: false, code: "invalid" };

  await store.clear(pairKey);
  await store.release(ipKey, IP_LIMIT);
  return { ok: true, userId: user.id };
}

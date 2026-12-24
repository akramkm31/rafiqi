import "server-only";
import { and, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { db } from "../db/client";
import { userRoles, users } from "../db/schema";
import { ADMIN_ROLES } from "./access";
import { hashCode, sha256, verifyCode } from "./codes";
import { IP_LIMIT, PAIR_LIMIT } from "./lockout";
import { loginStore } from "./store";
import { matchStep } from "./totp";
import { openTotp } from "./totp-vault";

export interface TeamCredentials { identifier: string; code: string; otp: string }
export type TeamLoginResult = { ok: true; userId: string } | { ok: false; code: "invalid" | "locked" };

// Compared against when there is no account, so both cases take the same time.
const decoy = hashCode("no-such-account");

/** Personal code plus authenticator code. Same lockout as the student sign-in. */
export async function checkTeamCredentials(input: TeamCredentials, ip: string): Promise<TeamLoginResult> {
  const now = new Date();
  const ipKey = sha256(`team-ip:${ip}`);
  const pairKey = sha256(`team-pair:${ip}:${input.identifier}`);
  if (!(await loginStore.hit(ipKey, IP_LIMIT, now)) || !(await loginStore.hit(pairKey, PAIR_LIMIT, now))) return { ok: false, code: "locked" };

  const [user] = await db()
    .select({ id: users.id, hash: users.activationCodeHash, secret: users.totpSecret, lastStep: users.totpLastStep })
    .from(users)
    .innerJoin(userRoles, and(eq(userRoles.userId, users.id), inArray(userRoles.role, [...ADMIN_ROLES])))
    .where(and(eq(users.matricule, input.identifier), isNull(users.suspendedAt)))
    .limit(1);

  const codeMatches = await verifyCode(input.code, user?.hash ?? (await decoy));
  // Opened after the personal code is right, and never kept.
  const secret = user?.secret && codeMatches ? openTotp(user.id, user.secret) : undefined;
  const step = user && secret ? matchStep(secret, input.otp, user.lastStep) : undefined;
  if (!user?.hash || !codeMatches || step === undefined) return { ok: false, code: "invalid" };

  // Claim the step atomically: two requests with the same code cannot both pass.
  const [claimed] = await db().update(users).set({ totpLastStep: step })
    .where(and(eq(users.id, user.id), or(isNull(users.totpLastStep), lt(users.totpLastStep, step))));
  if (claimed.affectedRows !== 1) return { ok: false, code: "invalid" };

  await loginStore.clear(pairKey);
  await loginStore.release(ipKey, IP_LIMIT);
  return { ok: true, userId: user.id };
}

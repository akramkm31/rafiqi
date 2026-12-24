import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "../db/client";
import { sessions, userRoles, users } from "../db/schema";
import type { Viewer } from "./access";
import { newSessionToken, sha256 } from "./codes";

const COOKIE = "rq_session";
const LIFETIME_MS = 30 * 24 * 60 * 60_000;

/** Database sessions, for the team inbox only: students use members/session.ts. Call from a Server Action or Route Handler (it sets a cookie). */
export async function createSession(userId: string, deviceLabel?: string, { secondFactor = false, lifetimeMs = LIFETIME_MS } = {}) {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + lifetimeMs);
  await db().insert(sessions).values({ userId, tokenHash: sha256(token), expiresAt, deviceLabel: deviceLabel?.slice(0, 120), secondFactorAt: secondFactor ? new Date() : null });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}

/** The signed-in user, read once per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db()
    .select({ id: users.id, status: users.accountStatus, secondFactorAt: sessions.secondFactorAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()), isNull(users.suspendedAt)))
    .limit(1);
  if (!row) return null;
  const roles = await db().select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, row.id));
  return { id: row.id, status: row.status, roles: roles.map((r) => r.role), secondFactor: row.secondFactorAt !== null };
});

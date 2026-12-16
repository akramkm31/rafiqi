import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client";
import { loginAttempts, users } from "../db/schema";
import { countAttempt, releaseAttempt } from "./lockout";
import type { LoginStore } from "./login";

export const loginStore: LoginStore = {
  hit: (key, limit, now) =>
    db().transaction(async (tx) => {
      // Make sure the row exists, then lock it for the rest of the transaction.
      await tx.insert(loginAttempts).values({ key, count: 0, firstAt: now }).onDuplicateKeyUpdate({ set: { key: sql`attempt_key` } });
      const [row] = await tx.select().from(loginAttempts).where(eq(loginAttempts.key, key)).for("update");
      const { allowed, state } = countAttempt(row, now, limit);
      if (allowed) await tx.update(loginAttempts).set(state).where(eq(loginAttempts.key, key));
      return allowed;
    }),

  release: (key, limit) =>
    db().transaction(async (tx) => {
      const [row] = await tx.select().from(loginAttempts).where(eq(loginAttempts.key, key)).for("update");
      if (row) await tx.update(loginAttempts).set(releaseAttempt(row, limit)).where(eq(loginAttempts.key, key));
    }),

  async clear(key) {
    await db().delete(loginAttempts).where(eq(loginAttempts.key, key));
  },

  async findByMatricule(matricule) {
    const [user] = await db()
      .select({ id: users.id, birthDate: users.birthDate, activationCodeHash: users.activationCodeHash, suspendedAt: users.suspendedAt })
      .from(users)
      .where(eq(users.matricule, matricule))
      .limit(1);
    return user;
  },
};

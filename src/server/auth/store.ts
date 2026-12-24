import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client";
import { loginAttempts } from "../db/schema";
import { countAttempt, releaseAttempt } from "./lockout";

/** Tries counted in the database: team sign-in, and messages sent through the database inbox. */
export const loginStore = {
  /** Atomically counts one try. False means the key is locked. */
  hit: (key: string, limit: number, now: Date): Promise<boolean> =>
    db().transaction(async (tx) => {
      // Make sure the row exists, then lock it for the rest of the transaction.
      await tx.insert(loginAttempts).values({ key, count: 0, firstAt: now }).onDuplicateKeyUpdate({ set: { key: sql`attempt_key` } });
      const [row] = await tx.select().from(loginAttempts).where(eq(loginAttempts.key, key)).for("update");
      const { allowed, state } = countAttempt(row, now, limit);
      if (allowed) await tx.update(loginAttempts).set(state).where(eq(loginAttempts.key, key));
      return allowed;
    }),

  release: (key: string, limit: number): Promise<void> =>
    db().transaction(async (tx) => {
      const [row] = await tx.select().from(loginAttempts).where(eq(loginAttempts.key, key)).for("update");
      if (row) await tx.update(loginAttempts).set(releaseAttempt(row, limit)).where(eq(loginAttempts.key, key));
    }),

  async clear(key: string): Promise<void> {
    await db().delete(loginAttempts).where(eq(loginAttempts.key, key));
  },
};

import "server-only";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { aiCounters } from "@/server/db/schema";

/** Atomic counters in MySQL, shared by every app instance and kept across restarts. */
export type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

/** Adds `amount` only if the counter stays within `limit`. The row is locked until the transaction ends. */
export async function take(tx: Tx, key: string, amount: number, limit: number, expiresAt: Date) {
  await tx.insert(aiCounters).values({ key, value: 0, expiresAt }).onDuplicateKeyUpdate({ set: { key: sql`${aiCounters.key}` } });
  const [result] = await tx.update(aiCounters).set({ value: sql`${aiCounters.value} + ${amount}` })
    .where(and(eq(aiCounters.key, key), sql`${aiCounters.value} + ${amount} <= ${limit}`));
  return result.affectedRows === 1;
}

export const add = (tx: Tx, key: string, amount: number) =>
  tx.update(aiCounters).set({ value: sql`${aiCounters.value} + ${amount}` }).where(eq(aiCounters.key, key));

export async function read(key: string) {
  const [row] = await db().select({ value: aiCounters.value }).from(aiCounters).where(eq(aiCounters.key, key));
  return row?.value ?? 0;
}

/** True for the one caller that creates the key, across all instances. */
export async function claim(key: string, expiresAt: Date) {
  try {
    await db().insert(aiCounters).values({ key, value: 1, expiresAt });
    return true;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    if ((e.cause?.code ?? e.code) === "ER_DUP_ENTRY") return false;
    throw error;
  }
}

/** Read committed: a count made after a lock is taken sees what the previous holder committed. */
export async function transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db().transaction(work, { isolationLevel: "read committed" });
    } catch (error) {
      const e = error as { code?: string; cause?: { code?: string } };
      if (attempt >= 3 || (e.cause?.code ?? e.code) !== "ER_LOCK_DEADLOCK") throw error;
    }
  }
}

let swept = 0;

/** Drops expired counters, at most once an hour per process. A failure only delays the cleanup. */
export async function sweepCounters(now: Date) {
  if (now.getTime() - swept < 3_600_000) return;
  swept = now.getTime();
  await db().delete(aiCounters).where(lt(aiCounters.expiresAt, now)).catch(() => console.error("assistant: counter cleanup failed"));
}

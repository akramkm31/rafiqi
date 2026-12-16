import "server-only";
import { db } from "./db/client";
import { auditLog } from "./db/schema";

/** Record every write, and every read of sensitive data, made with elevated rights. Never put the data itself in `meta`. */
export async function audit(entry: { actorId: string | null; action: string; targetType?: string; targetId?: string; meta?: Record<string, string | number | boolean> }) {
  await db().insert(auditLog).values(entry);
}

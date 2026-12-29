import "server-only";
import { createHash } from "node:crypto";
import { limits } from "@/server/assistant/config";
import { take, transaction } from "@/server/assistant/store";

const hash = (s: string) => createHash("sha256").update(s).digest("base64url");
class Full extends Error {}

/** One answer of one student, counted for the day and the month (UTC): both or neither. */
export async function takeStudentAnswer(studentId: string, now = new Date()): Promise<boolean> {
  const max = limits().revision;
  const day = now.toISOString().slice(0, 10), month = day.slice(0, 7);
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const key = `q:revision:${hash(studentId)}`;
  try {
    await transaction(async (tx) => {
      // A limit of 0 closes: `take` then accepts nothing.
      if (!(await take(tx, `${key}:${day}`, 1, max.perStudentDay, new Date(Date.UTC(y, m, now.getUTCDate() + 1))))) throw new Full();
      if (!(await take(tx, `${key}:${month}`, 1, max.perStudentMonth, new Date(Date.UTC(y, m + 1, 1))))) throw new Full();
    });
    return true;
  } catch (e) {
    if (e instanceof Full) return false;
    throw e;
  }
}

import "server-only";
import { createHash } from "node:crypto";
import { clientIp } from "@/server/http";
import { getStudent } from "@/server/members/session";
import { limits, type AiKind } from "./config";
import { sweepCounters, take, transaction } from "./store";

/**
 * Hourly quota of one client, counted in the database before the request body is read.
 * A signed-in student is counted on their account, so a shared campus address does not hold them back.
 * A visitor is counted on their address (see clientIp).
 */
const HOUR = 3_600_000;
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");

export async function takeClientQuota(kind: AiKind, request: Request, now = new Date()) {
  // An unreadable session only costs the student the higher quota.
  const student = await getStudent(request).catch(() => {
    console.error("assistant: student session could not be read, using the visitor quota");
    return undefined;
  });
  const level = student ? "student" : "visitor";
  const max = limits().hourly[kind][level];
  const hour = Math.floor(now.getTime() / HOUR);
  const key = `q:${kind}:${level}:${hash(student ? student.id : clientIp(request))}:${hour}`;
  await sweepCounters(now);
  return max > 0 && transaction((tx) => take(tx, key, 1, max, new Date((hour + 1) * HOUR)));
}

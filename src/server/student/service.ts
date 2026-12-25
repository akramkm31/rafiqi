import "server-only";
import { apply, merge, type StudentOp, type StudentState } from "@/features/student/rules";
import type { Member } from "@/server/desk/members";
import { agreed, Denied, stillAgrees } from "@/server/rafiqi/gateway";
import { store } from "@/server/rafiqi/store";

/**
 * A student's own steps, reminders, favourites and basic profile, on the server. Kept only with the consent
 * "rafiqi_personnalisation"; without it they live on the device alone. The rules are in features/student/rules.ts.
 */
const PURPOSE = "rafiqi_personnalisation";
const check = (student: Member) => { if (!agreed(student, PURPOSE)) throw new Denied("consent", 403); };

async function change(student: Member, fn: (s: StudentState) => StudentState): Promise<StudentState> {
  check(student);
  const next = await store().states.change(student.id, fn);
  // Withdrawn, or the account erased, while this was being written: it must not stay behind.
  if (await stillAgrees(student.id, PURPOSE)) return next;
  await store().states.erase(student.id);
  throw new Denied("consent", 403);
}

export async function readState(student: Member): Promise<StudentState> {
  check(student);
  return store().states.read(student.id);
}
export const importState = (student: Member, device: StudentState) => change(student, (s) => merge(s, device));
export const applyOps = (student: Member, ops: StudentOp[]) => change(student, (s) => ops.reduce(apply, s));

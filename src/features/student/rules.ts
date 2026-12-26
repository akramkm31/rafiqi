import { z } from "zod";
import { JOURNEY } from "@/i18n/copyDash";

/**
 * What a student does with their steps, reminders, favourites and basic profile. One set of rules, used by the
 * buttons, by the server and later by Rafiqi's tools, so that the three can never disagree.
 */

/** The steps only a foreign student has would say that they are one: they stay on the device, always. */
export const DEVICE_ONLY_STEPS: ReadonlySet<string> = new Set(JOURNEY.filter((s) => s.foreignOnly).map((s) => s.id));
const STEP_IDS = JOURNEY.filter((s) => !s.foreignOnly).map((s) => s.id) as [string, ...string[]];

const LIMITS = { reminders: 500, favourites: 500 } as const;
const itemId = z.string().regex(/^[\w:.-]{1,80}$/);
const short = z.string().trim().min(1).max(120);

export const reminderSchema = z.strictObject({
  id: itemId, date: z.iso.date(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  type: z.enum(["class", "exam", "deadline", "sport", "culture", "academic"]), title: z.string().trim().min(1).max(200),
});
export type Reminder = z.infer<typeof reminderSchema>;

/** Closed on purpose: an access need, an origin, a country, a living situation or a study language is refused, not ignored. */
export const profileSchema = z.strictObject({
  language: z.enum(["fr", "ar", "en"]), register: z.enum(["tu", "vous"]),
  city: short, university: short, faculty: short, field: short, level: short, residence: short,
}).partial();
export type StudentProfile = z.infer<typeof profileSchema>;

const stepStatus = z.enum(["done", "later"]);
export const stateSchema = z.strictObject({
  profile: profileSchema,
  steps: z.partialRecord(z.enum(STEP_IDS), stepStatus),
  reminders: z.array(reminderSchema).max(LIMITS.reminders),
  favourites: z.array(itemId).max(LIMITS.favourites),
});
export type StudentState = z.infer<typeof stateSchema>;
export const emptyState = (): StudentState => ({ profile: {}, steps: {}, reminders: [], favourites: [] });

/** Keeps what is valid, one item at a time: for data from a device or from an older version of the app. */
export function clean(raw: unknown): StudentState {
  const from = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const entries = (v: unknown) => Object.entries(v && typeof v === "object" ? v : {});
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  return {
    profile: Object.fromEntries(entries(from.profile).filter(([k, v]) => v !== undefined && profileSchema.safeParse({ [k]: v }).success)),
    steps: Object.fromEntries(entries(from.steps).filter(([k, v]) => STEP_IDS.includes(k) && stepStatus.safeParse(v).success)),
    reminders: list(from.reminders).flatMap((r) => { const ok = reminderSchema.safeParse(r); return ok.success ? [ok.data] : []; }).slice(0, LIMITS.reminders),
    favourites: [...new Set(list(from.favourites).flatMap((x) => { const ok = itemId.safeParse(x); return ok.success ? [ok.data] : []; }))].slice(0, LIMITS.favourites),
  };
}

export const opSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("step"), id: z.enum(STEP_IDS), status: z.enum(["done", "later", "todo"]) }),
  z.strictObject({ op: z.literal("remind"), reminder: reminderSchema }),
  z.strictObject({ op: z.literal("unremind"), id: itemId }),
  z.strictObject({ op: z.literal("favourite"), id: itemId, on: z.boolean() }),
  z.strictObject({ op: z.literal("profile"), profile: profileSchema }),
]);
export type StudentOp = z.infer<typeof opSchema>;

export class StudentError extends Error {
  constructor(public code: "full") { super(code); }
}

/** Each operation sets a value rather than flipping it, so one received twice changes nothing the second time. */
export function apply(s: StudentState, op: StudentOp): StudentState {
  switch (op.op) {
    case "step": {
      const steps = { ...s.steps };
      if (op.status === "todo") delete steps[op.id];
      else steps[op.id] = op.status;
      return { ...s, steps };
    }
    case "remind": {
      const rest = s.reminders.filter((r) => r.id !== op.reminder.id);
      if (rest.length >= LIMITS.reminders) throw new StudentError("full");
      const i = s.reminders.findIndex((r) => r.id === op.reminder.id);
      return { ...s, reminders: i < 0 ? [...rest, op.reminder] : rest.toSpliced(i, 0, op.reminder) };
    }
    case "unremind": return { ...s, reminders: s.reminders.filter((r) => r.id !== op.id) };
    case "favourite": {
      const rest = s.favourites.filter((x) => x !== op.id);
      if (!op.on) return { ...s, favourites: rest };
      if (s.favourites.includes(op.id)) return s;
      if (rest.length >= LIMITS.favourites) throw new StudentError("full");
      return { ...s, favourites: [...rest, op.id] };
    }
    case "profile": return { ...s, profile: { ...s.profile, ...op.profile } };
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The operations that lead from one state to the other. */
export function changes(from: StudentState, to: StudentState): StudentOp[] {
  const ops: StudentOp[] = [];
  for (const id of STEP_IDS) if (from.steps[id] !== to.steps[id]) ops.push({ op: "step", id, status: to.steps[id] ?? "todo" });
  const had = new Map(from.reminders.map((r) => [r.id, r])), has = new Set(to.reminders.map((r) => r.id));
  for (const r of from.reminders) if (!has.has(r.id)) ops.push({ op: "unremind", id: r.id });
  for (const r of to.reminders) if (!same(had.get(r.id), r)) ops.push({ op: "remind", reminder: r });
  for (const id of from.favourites) if (!to.favourites.includes(id)) ops.push({ op: "favourite", id, on: false });
  for (const id of to.favourites) if (!from.favourites.includes(id)) ops.push({ op: "favourite", id, on: true });
  const profile = Object.fromEntries(Object.entries(to.profile).filter(([k, v]) => v !== undefined && from.profile[k as keyof StudentProfile] !== v));
  if (Object.keys(profile).length) ops.push({ op: "profile", profile });
  return ops;
}

/** A device seen for the first time: what it holds is added, nothing already known is lost or replaced. */
export function merge(known: StudentState, device: StudentState): StudentState {
  const steps = { ...known.steps };
  for (const [id, status] of Object.entries(device.steps)) if (steps[id] !== "done") steps[id] = status;
  const ids = new Set(known.reminders.map((r) => r.id));
  return {
    profile: { ...device.profile, ...known.profile }, steps,
    reminders: [...known.reminders, ...device.reminders.filter((r) => !ids.has(r.id))].slice(0, LIMITS.reminders),
    favourites: [...new Set([...known.favourites, ...device.favourites])].slice(0, LIMITS.favourites),
  };
}

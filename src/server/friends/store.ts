import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { PICKUP_ENABLED } from "@/features/companion/pickup";
import type { Member } from "@/server/desk/members";
import { sendToken } from "@/server/crypto/sendToken";
import { checkDisk } from "@/server/storage/disk";
import { createStore } from "@/server/storage/store";
import { sendKeySchema } from "@/lib/sendKey";
import { leaks } from "./privacy";

/**
 * Friendship requests, shown to signed-in students only, under a pseudonym. Stored
 * encrypted, in files or in MySQL: src/server/storage/store.ts. Retention: docs/retention.md.
 */
/** "rapide": be picked up on arrival. "amitie": swap skills and discover the city together. */
export type Kind = "rapide" | "amitie";
/** What another signed-in student sees: no name, country, university or arrival date. */
export interface PublicRequest {
  id: string;
  kind: Kind;
  createdAt: string;
  /** Random pseudonym, not derived from the student. */
  alias: string;
  city: string;
  skills: string[];
  languages: string[];
  want: string;
  about: string;
  accepted: number;
}
/** Seen only by the student who published the request. */
export interface Acceptance {
  id: string; at: string; name: string; whatsapp: string; message: string;
  /** Sent by a signed-in student. The WhatsApp number itself is never verified. */
  student: boolean;
}
/** `by` and `ownerId` are member ids: never sent to a browser. Both are absent on posts made before sign-in was required. */
interface Stored extends Omit<PublicRequest, "accepted"> {
  /** Arrival day, YYYY-MM-DD. Only on "rapide", and only the administration reads it. */
  date: string;
  /** When the author agreed to publish. A post without it is shown to nobody. */
  consentAt?: string;
  tokenHash: string; ownerId?: string; reviewed?: boolean; hidden?: boolean; reports: string[];
  acceptances: (Omit<Acceptance, "student"> & { by?: string })[];
}

export class FriendsError extends Error {
  constructor(public code: "invalid" | "consent" | "contact_in_public" | "not_found" | "full" | "limit" | "unauthorized" | "own" | "already", public status: number) { super(code); }
}

const MAX_REQUESTS = 2000, MAX_ACTIVE = 5, MAX_ACCEPTANCES = 50, MAX_LISTED = 50;
const HOUR = 3_600_000, DAY = 24 * HOUR, KEEP_FRIENDSHIP = 180 * DAY;
/** A pick-up request ends this long after the arrival day is over (24 h unless configured). */
const arrivalTtl = () => {
  const h = Number(process.env.RAFIQI_ARRIVAL_TTL_HOURS || 24);
  return (Number.isFinite(h) && h >= 0 ? h : 24) * HOUR;
};
/** An unreadable date counts as expired. A friendship request ends after six months. */
const isCurrent = (r: Stored, now = Date.now()) =>
  r.kind === "rapide" ? Date.parse(r.date) + DAY + arrivalTtl() > now : Date.parse(r.createdAt) + KEEP_FRIENDSHIP > now;

const alias = () => randomBytes(3).toString("hex").toUpperCase();
/** Posts made before pseudonyms held a name, a country and a university: all three are erased. */
function minimize(r: Stored & { name?: string; country?: string; university?: string }): Stored {
  delete r.name;
  delete r.country;
  delete r.university;
  r.alias ??= alias();
  r.city ??= "";
  return r;
}

/** Every change first erases expired posts, with their replies, and migrates old ones. */
const store = createStore<{ requests: Stored[] }>({ name: "amitie", lists: ["requests"], bare: true, lock: "amitie-lock" }, (d) => {
  d.requests = d.requests.filter((r) => isCurrent(r)).map(minimize);
});
const change = <T>(fn: (all: Stored[]) => T) => store.change((d) => fn(d.requests));

/** Erases what has expired and returns what is left. Also run every hour: src/instrumentation.ts. */
export const sweep = () => change((all) => all);

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const id = () => randomBytes(9).toString("base64url");
const text = (v: unknown, max: number, required = false) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length > max || (required && !s)) throw new FriendsError("invalid", 400);
  return s;
};
const list = (v: unknown) => {
  if (!Array.isArray(v) || v.length > 20) throw new FriendsError("invalid", 400);
  return [...new Set(v.map((x) => text(x, 50, true)))];
};
/** Proven by the post's secret token, or by the session of the student who published it. */
const owns = (r: Stored, token: unknown, student?: Member) =>
  (!!student && r.ownerId === student.id) || (typeof token === "string" && timingSafeEqual(Buffer.from(hash(token)), Buffer.from(r.tokenHash)));
const find = (all: Stored[], reqId: unknown) => {
  const r = all.find((x) => x.id === reqId);
  if (!r) throw new FriendsError("not_found", 404);
  return r;
};
const toPublic = (r: Stored): PublicRequest => ({
  id: r.id, kind: r.kind, createdAt: r.createdAt, alias: r.alias, city: r.city,
  skills: r.skills, languages: r.languages, want: r.want, about: r.about, accepted: r.acceptances.length,
});
const listed = (r: Stored, kind: Kind) => r.kind === kind && !r.hidden && !!r.consentAt && (kind !== "rapide" || PICKUP_ENABLED);
const assertNoLeak = (values: string[]) => {
  if (leaks(values.join("\n"))) throw new FriendsError("contact_in_public", 400);
};

/** For signed-in students only: the caller checks the session. */
export async function listRequests(kind: Kind): Promise<PublicRequest[]> {
  return (await sweep()).filter((r) => listed(r, kind)).map(toPublic).reverse().slice(0, MAX_LISTED);
}

/** All a visitor without a session may know. */
export async function countRequests(kind: Kind) {
  return (await sweep()).filter((r) => listed(r, kind)).length;
}

/** For the administration: everything, including hidden posts. Never the private replies. */
export async function adminListRequests() {
  return (await sweep()).map((r) => ({ ...toPublic(r), date: r.date, visible: !!r.consentAt, reports: r.reports.length, reviewed: r.reviewed === true, hidden: r.hidden === true })).reverse();
}

/** Moderation is the team's decision: reports alone never hide a post. */
export function adminKeepRequest(reqId: string) {
  return change((all) => {
    const r = all.find((x) => x.id === reqId);
    if (r) { r.reviewed = true; r.hidden = false; }
    return !!r;
  });
}

/** Takes a post off the public list without deleting it. "Keep" puts it back. */
export function adminHideRequest(reqId: string) {
  return change((all) => {
    const r = all.find((x) => x.id === reqId);
    if (r) { r.reviewed = true; r.hidden = true; }
    return !!r;
  });
}

export function adminRemoveRequest(reqId: string) {
  return change((all) => {
    const i = all.findIndex((x) => x.id === reqId);
    if (i < 0) return false;
    all.splice(i, 1);
    return true;
  });
}

export async function createRequest(b: Record<string, unknown>, student: Member) {
  // Only these fields are kept: a name or a university sent anyway is dropped.
  const data = {
    city: text(b.city, 40), skills: list(b.skills), languages: list(b.languages), want: text(b.want, 500), about: text(b.about, 800),
  };
  if (!data.skills.length) throw new FriendsError("invalid", 400);
  assertNoLeak(Object.values(data).flat());
  if (b.consent !== true) throw new FriendsError("consent", 400);
  const kind = b.kind;
  if (kind !== "rapide" && kind !== "amitie") throw new FriendsError("invalid", 400);
  if (kind === "rapide" && !PICKUP_ENABLED) throw new FriendsError("not_found", 404);
  // Checked apart from the text fields: a date would otherwise look like a phone number.
  const date = kind === "rapide" ? text(b.date, 10, true) : "";
  if (date) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : Number.NaN;
    if (!(day > Date.now() - 2 * DAY && day < Date.now() + 366 * DAY)) throw new FriendsError("invalid", 400);
  }
  const key = sendKeySchema.safeParse(b.key);
  if (!key.success) throw new FriendsError("invalid", 400);
  const token = sendToken("post", key.data), tokenHash = hash(token);
  if ((await checkDisk()).level === "critical") throw new FriendsError("full", 503);
  return change((all) => {
    const first = key.data && all.find((r) => r.tokenHash === tokenHash && r.ownerId === student.id);
    if (first) return { id: first.id, token };
    if (all.length >= MAX_REQUESTS) throw new FriendsError("full", 503);
    if (all.filter((r) => r.ownerId === student.id).length >= MAX_ACTIVE) throw new FriendsError("limit", 429);
    const now = new Date().toISOString();
    const r: Stored = { id: id(), createdAt: now, consentAt: now, kind, date, alias: alias(), ...data, tokenHash, ownerId: student.id, reports: [], acceptances: [] };
    all.push(r);
    return { id: r.id, token };
  });
}

/** A student who leaves, or whom the administration removed: their posts, replies and reports go too. */
export function forgetStudent(studentId: string) {
  return change((all) => {
    for (const r of all) {
      r.acceptances = r.acceptances.filter((a) => a.by !== studentId);
      r.reports = r.reports.filter((by) => by !== studentId);
    }
    all.splice(0, all.length, ...all.filter((r) => r.ownerId !== studentId));
  });
}

/**
 * The author, proven by the token, agrees to show a post made before consent was asked. Those posts have no known
 * author, so only a signed-in student can put one online, and it becomes theirs.
 */
export function grantConsent(b: Record<string, unknown>, student: Member) {
  return change((all) => {
    const r = find(all, b.id);
    if (!owns(r, b.token)) throw new FriendsError("not_found", 404);
    if (b.consent !== true) throw new FriendsError("consent", 400);
    assertNoLeak([r.city, ...r.skills, ...r.languages, r.want, r.about]);
    if (r.ownerId && r.ownerId !== student.id) throw new FriendsError("not_found", 404);
    r.ownerId = student.id;
    r.consentAt ??= new Date().toISOString();
  });
}

export function acceptRequest(b: Record<string, unknown>, student: Member) {
  const a = {
    id: id(), at: new Date().toISOString(), by: student.id,
    // The name the administration recorded wins over the one typed in the form.
    name: student.firstName || text(b.name, 60, true), whatsapp: text(b.whatsapp, 25, true), message: text(b.message, 500),
  };
  if (!/^\+?[\d\s().-]{9,25}$/.test(a.whatsapp)) throw new FriendsError("invalid", 400);
  return change((all) => {
    const r = find(all, b.id);
    if (!listed(r, r.kind)) throw new FriendsError("not_found", 404);
    if (r.ownerId === student.id) throw new FriendsError("own", 403);
    if (r.acceptances.some((x) => x.by === student.id)) throw new FriendsError("already", 409);
    if (r.acceptances.length >= MAX_ACCEPTANCES) throw new FriendsError("full", 409);
    r.acceptances.push(a);
  });
}

/** The author's own post, as others see it, and whether it still waits for their consent. */
export async function ownRequest(b: Record<string, unknown>, student?: Member) {
  const r = find(await sweep(), b.id);
  if (!owns(r, b.token, student)) throw new FriendsError("not_found", 404);
  return { request: toPublic(r), needsConsent: !r.consentAt };
}

/** The posts of a signed-in student, on any device. */
export const ownPosts = async (student: Member) => (await sweep()).filter((r) => r.ownerId === student.id).map(({ id, kind }) => ({ id, kind })).reverse();

/** For "export my data": their posts with the replies received, and the replies and reports they sent. No id of another person. */
export async function exportStudent(studentId: string) {
  const all = await sweep();
  return {
    posts: all.filter((r) => r.ownerId === studentId).map((r) => ({
      ...toPublic(r), date: r.date || undefined, consentAt: r.consentAt, replies: (r.kind === "rapide" && !PICKUP_ENABLED ? [] : r.acceptances).map(({ at, name, whatsapp, message }) => ({ at, name, whatsapp, message })),
    })),
    replies: all.flatMap((r) => r.acceptances.filter((a) => a.by === studentId).map(({ at, name, whatsapp, message }) => ({ post: r.id, at, name, whatsapp, message }))),
    reported: all.filter((r) => r.reports.includes(studentId)).map((r) => r.id),
  };
}

/** Only the holder of the post's token, or its author signed in. A signed-in holder of an older post is recorded as its owner. */
export async function acceptancesFor(b: Record<string, unknown>, student?: Member): Promise<Acceptance[]> {
  const r = find(await sweep(), b.id);
  if (!owns(r, b.token, student)) throw new FriendsError("not_found", 404);
  if (student && !r.ownerId) await change((all) => { const x = find(all, r.id); x.ownerId ??= student.id; });
  // While pickup is off, nobody is put in touch with a person who offered to meet them: neither side was checked.
  if (r.kind === "rapide" && !PICKUP_ENABLED) return [];
  return r.acceptances.map(({ id, at, name, whatsapp, message, by }) => ({ id, at, name, whatsapp, message, student: !!by }));
}

export function deleteRequest(b: Record<string, unknown>, student?: Member) {
  return change((all) => {
    const r = find(all, b.id);
    if (!owns(r, b.token, student)) throw new FriendsError("not_found", 404);
    all.splice(all.indexOf(r), 1);
  });
}

/** Erases every post whose token matches. Others are passed over: the answer says nothing about them. */
export function erasePosts(posts: { id: string; token: string }[]) {
  return change((all) => {
    const gone = new Set(posts.filter((p) => all.some((r) => r.id === p.id && owns(r, p.token))).map((p) => p.id));
    all.splice(0, all.length, ...all.filter((r) => !gone.has(r.id)));
  });
}

/** Puts the post in front of the team. A second report from the same student changes nothing. */
export function reportRequest(b: Record<string, unknown>, student: Member) {
  return change((all) => {
    const r = find(all, b.id);
    if (!r.reports.includes(student.id)) r.reports.push(student.id);
  });
}

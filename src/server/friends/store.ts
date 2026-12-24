import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { PICKUP_ENABLED } from "@/features/companion/pickup";
import type { Member } from "@/server/desk/members";
import { withLock } from "./lock";

/**
 * Friendship requests, shared between all students. Kept in one JSON file outside the app folder
 * (every deploy replaces the app folder). Fits a single Node process and a few thousand requests;
 * move to the database when the site has one.
 */
/** "rapide": be picked up on arrival. "amitie": swap skills and discover the city together. */
export type Kind = "rapide" | "amitie";
export interface PublicRequest {
  id: string;
  kind: Kind;
  /** Arrival day, YYYY-MM-DD. Only on "rapide". */
  date: string;
  createdAt: string;
  name: string;
  country: string;
  university: string;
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
  tokenHash: string; ownerId?: string; reviewed?: boolean; hidden?: boolean; reports: string[];
  acceptances: (Omit<Acceptance, "student"> & { by?: string })[];
}

export class FriendsError extends Error {
  constructor(public code: "invalid" | "contact_in_public" | "not_found" | "full" | "limit" | "unauthorized" | "own" | "already", public status: number) { super(code); }
}

const dir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
const file = () => path.join(dir(), "amitie.json");
const MAX_REQUESTS = 2000, MAX_ACCEPTANCES = 50;
const DAY = 86_400_000, KEEP_AFTER_ARRIVAL = 7 * DAY, KEEP_FRIENDSHIP = 180 * DAY;
/** A pick-up request ends a week after the arrival day, a friendship request after six months. */
const isCurrent = (r: Stored, now = Date.now()) =>
  r.kind === "rapide" ? Date.parse(r.date) + KEEP_AFTER_ARRIVAL > now : Date.parse(r.createdAt) + KEEP_FRIENDSHIP > now;

async function read(): Promise<Stored[]> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as Stored[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

/** One change at a time, written to a temporary file first so a crash can't leave half a file. */
function change<T>(fn: (all: Stored[]) => T): Promise<T> {
  return withLock(dir(), async () => {
    const all = await read();
    const out = fn(all);
    await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
    return out;
  });
}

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
/** Phone numbers, e-mails and links are kept out of what everyone can read. */
const CONTACT = /(\+?[\d٠-٩][\d٠-٩\s().-]{7,}[\d٠-٩])|([^\s@]+@[^\s@]+\.[^\s@]+)|(https?:\/\/|www\.|wa\.me|t\.me)/i;

const owns = (r: Stored, token: unknown) =>
  typeof token === "string" && timingSafeEqual(Buffer.from(hash(token)), Buffer.from(r.tokenHash));
const find = (all: Stored[], reqId: unknown) => {
  const r = all.find((x) => x.id === reqId);
  if (!r) throw new FriendsError("not_found", 404);
  return r;
};
const toPublic = (r: Stored): PublicRequest => ({
  id: r.id, kind: r.kind, date: r.date, createdAt: r.createdAt, name: r.name, country: r.country, university: r.university,
  skills: r.skills, languages: r.languages, want: r.want, about: r.about, accepted: r.acceptances.length,
});

export async function listRequests(kind: Kind): Promise<PublicRequest[]> {
  if (kind === "rapide" && !PICKUP_ENABLED) return [];
  return (await read()).filter((r) => r.kind === kind && isCurrent(r) && !r.hidden).map(toPublic).reverse().slice(0, 200);
}

/** For the administration: everything, including hidden posts. Never the private replies. */
export async function adminListRequests() {
  return (await read()).map((r) => ({ ...toPublic(r), reports: r.reports.length, reviewed: r.reviewed === true, hidden: r.hidden === true })).reverse();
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

export function createRequest(b: Record<string, unknown>, student: Member) {
  const data = {
    name: text(b.name, 60, true), country: text(b.country, 60), university: text(b.university, 120),
    skills: list(b.skills), languages: list(b.languages), want: text(b.want, 500), about: text(b.about, 800),
  };
  if (!data.skills.length) throw new FriendsError("invalid", 400);
  if (CONTACT.test(Object.values(data).flat().join("\n"))) throw new FriendsError("contact_in_public", 400);
  const kind = b.kind;
  if (kind !== "rapide" && kind !== "amitie") throw new FriendsError("invalid", 400);
  if (kind === "rapide" && !PICKUP_ENABLED) throw new FriendsError("not_found", 404);
  // Checked apart from the text fields: a date would otherwise look like a phone number.
  const date = kind === "rapide" ? text(b.date, 10, true) : "";
  if (date) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : Number.NaN;
    if (!(day > Date.now() - 2 * DAY && day < Date.now() + 366 * DAY)) throw new FriendsError("invalid", 400);
  }
  const token = randomBytes(24).toString("base64url");
  return change((all) => {
    all.splice(0, all.length, ...all.filter((r) => isCurrent(r)));
    if (all.length >= MAX_REQUESTS) throw new FriendsError("full", 503);
    const r: Stored = { id: id(), createdAt: new Date().toISOString(), kind, date, ...data, tokenHash: hash(token), ownerId: student.id, reports: [], acceptances: [] };
    all.push(r);
    return { id: r.id, token };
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
    if (r.hidden || !isCurrent(r) || (r.kind === "rapide" && !PICKUP_ENABLED)) throw new FriendsError("not_found", 404);
    if (r.ownerId === student.id) throw new FriendsError("own", 403);
    if (r.acceptances.some((x) => x.by === student.id)) throw new FriendsError("already", 409);
    if (r.acceptances.length >= MAX_ACCEPTANCES) throw new FriendsError("full", 409);
    r.acceptances.push(a);
  });
}

/** Only the holder of the post's token. A signed-in holder of an older post is recorded as its owner. */
export async function acceptancesFor(b: Record<string, unknown>, student?: Member): Promise<Acceptance[]> {
  const r = find(await read(), b.id);
  if (!owns(r, b.token)) throw new FriendsError("not_found", 404);
  if (student && !r.ownerId) await change((all) => { const x = find(all, r.id); x.ownerId ??= student.id; });
  return r.acceptances.map(({ id, at, name, whatsapp, message, by }) => ({ id, at, name, whatsapp, message, student: !!by }));
}

export function deleteRequest(b: Record<string, unknown>) {
  return change((all) => {
    const r = find(all, b.id);
    if (!owns(r, b.token)) throw new FriendsError("not_found", 404);
    all.splice(all.indexOf(r), 1);
  });
}

/** Puts the post in front of the team. A second report from the same student changes nothing. */
export function reportRequest(b: Record<string, unknown>, student: Member) {
  return change((all) => {
    const r = find(all, b.id);
    if (!r.reports.includes(student.id)) r.reports.push(student.id);
  });
}

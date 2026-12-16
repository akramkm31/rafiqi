import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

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
export interface Acceptance { id: string; at: string; name: string; whatsapp: string; message: string }
interface Stored extends Omit<PublicRequest, "accepted"> { tokenHash: string; reports: string[]; acceptances: Acceptance[] }

export class FriendsError extends Error {
  constructor(public code: "invalid" | "contact_in_public" | "not_found" | "full" | "limit", public status: number) { super(code); }
}

const dir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
const file = () => path.join(dir(), "amitie.json");
const MAX_REQUESTS = 2000, MAX_ACCEPTANCES = 50, HIDE_AFTER_REPORTS = 3;

async function read(): Promise<Stored[]> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as Stored[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

let queue: Promise<unknown> = Promise.resolve();
/** One change at a time, written to a temporary file first so a crash can't leave half a file. */
function change<T>(fn: (all: Stored[]) => T): Promise<T> {
  const run = queue.then(async () => {
    const all = await read();
    const out = fn(all);
    await mkdir(dir(), { recursive: true });
    await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
    return out;
  });
  queue = run.catch(() => {});
  return run;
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
  return (await read()).filter((r) => r.kind === kind && r.reports.length < HIDE_AFTER_REPORTS).map(toPublic).reverse().slice(0, 200);
}

/** For the administration: everything, including posts hidden after reports. Never the private replies. */
export async function adminListRequests() {
  return (await read()).map((r) => ({ ...toPublic(r), reports: r.reports.length })).reverse();
}

export function adminRemoveRequest(reqId: string) {
  return change((all) => {
    const i = all.findIndex((x) => x.id === reqId);
    if (i < 0) return false;
    all.splice(i, 1);
    return true;
  });
}

export function createRequest(b: Record<string, unknown>) {
  const data = {
    name: text(b.name, 60, true), country: text(b.country, 60), university: text(b.university, 120),
    skills: list(b.skills), languages: list(b.languages), want: text(b.want, 500), about: text(b.about, 800),
  };
  if (!data.skills.length) throw new FriendsError("invalid", 400);
  if (CONTACT.test(Object.values(data).flat().join("\n"))) throw new FriendsError("contact_in_public", 400);
  const kind = b.kind;
  if (kind !== "rapide" && kind !== "amitie") throw new FriendsError("invalid", 400);
  // Checked apart from the text fields: a date would otherwise look like a phone number.
  const date = kind === "rapide" ? text(b.date, 10, true) : "";
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new FriendsError("invalid", 400);
  const token = randomBytes(24).toString("base64url");
  return change((all) => {
    if (all.length >= MAX_REQUESTS) throw new FriendsError("full", 503);
    const r: Stored = { id: id(), createdAt: new Date().toISOString(), kind, date, ...data, tokenHash: hash(token), reports: [], acceptances: [] };
    all.push(r);
    return { id: r.id, token };
  });
}

export function acceptRequest(b: Record<string, unknown>) {
  const a: Acceptance = { id: id(), at: new Date().toISOString(), name: text(b.name, 60, true), whatsapp: text(b.whatsapp, 25, true), message: text(b.message, 500) };
  if (!/^\+?[\d\s().-]{9,25}$/.test(a.whatsapp)) throw new FriendsError("invalid", 400);
  return change((all) => {
    const r = find(all, b.id);
    if (r.acceptances.length >= MAX_ACCEPTANCES) throw new FriendsError("full", 409);
    r.acceptances.push(a);
  });
}

export async function acceptancesFor(b: Record<string, unknown>): Promise<Acceptance[]> {
  const r = find(await read(), b.id);
  if (!owns(r, b.token)) throw new FriendsError("not_found", 404);
  return r.acceptances;
}

export function deleteRequest(b: Record<string, unknown>) {
  return change((all) => {
    const r = find(all, b.id);
    if (!owns(r, b.token)) throw new FriendsError("not_found", 404);
    all.splice(all.indexOf(r), 1);
  });
}

export function reportRequest(b: Record<string, unknown>, who: string) {
  return change((all) => {
    const r = find(all, b.id);
    const h = hash(who);
    if (!r.reports.includes(h)) r.reports.push(h);
  });
}

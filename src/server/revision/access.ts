import "server-only";
import { createHmac } from "node:crypto";
import { limits } from "@/server/assistant/config";
import { sweepCounters, take, transaction } from "@/server/assistant/store";
import { cookieAttributes, cookieValue, sameMac } from "@/server/members/session";

/**
 * The revision assistant on its own page (/revision), before My Rafiqi opens to everyone: a small group enters with
 * access codes. A code is worked out from its number and REVISION_CODE_KEY, so nothing is stored and nothing links a
 * code to a person on the server. `npm run revision:codes` prints them (scripts/revision-codes.mjs, same formula).
 */
const KEY_LENGTH = 32;
/** No I, L, O or U: read aloud or copied by hand, they are taken for something else. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const DAYS = 30;
const COOKIE = "rafiqi_revision";
/** Change it with the texts of the entrance page: everyone is then asked again. */
export const TERMS = "2026-12";

const codeKey = () => {
  const key = process.env.REVISION_CODE_KEY?.trim();
  return key && key.length >= KEY_LENGTH ? key : undefined;
};
const mac = (key: string, text: string) => createHmac("sha256", key).update(text).digest();

/** "007-K4M9P-2XQRT": the number, then 50 bits. */
export function codeOf(n: number, key: string) {
  const bits = [...mac(key, `revision-code:v1:${n}`).subarray(0, 10)].map((b) => ALPHABET[b & 31]).join("");
  return `${String(n).padStart(3, "0")}-${bits.slice(0, 5)}-${bits.slice(5)}`;
}

/** The numbers in use. A wrong setting opens nothing. */
function active(n: number) {
  const count = Number(process.env.REVISION_CODES?.trim() || 30);
  const off = (process.env.REVISION_CODES_OFF ?? "").split(",").map((s) => s.trim()).filter(Boolean).map(Number);
  return Number.isInteger(n) && n >= 1 && Number.isInteger(count) && count <= 999 && n <= count && off.every(Number.isInteger) && !off.includes(n);
}

/** The number of a code typed by a student, whatever the case, spaces and dashes. */
export function readCode(typed: string): number | undefined {
  const key = codeKey();
  const text = typed.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  const n = Number(text.slice(0, 3));
  if (!key || !/^\d{3}[0-9A-Z]{10}$/.test(text)) return undefined;
  return sameMac(text, codeOf(n, key).replaceAll("-", "")) && active(n) ? n : undefined;
}

/**
 * Open to students with a code. A built app needs all of it: the switch, the key of the codes, the database that counts
 * and the AI. In development the page can be tried without a database: nothing is counted then.
 */
export function isOnline() {
  if (process.env.REVISION_EN_LIGNE !== "1" || !codeKey()) return false;
  if (process.env.NODE_ENV !== "production") return true;
  return !!process.env.DATABASE_URL && !!process.env.GEMINI_API_KEY?.trim() && process.env.AI_PROVIDER !== "fake";
}

const sign = (value: string) => mac(codeKey()!, `revision-session:v1:${value}`).toString("hex");
/** Given only to someone who said they are an adult and agreed to the sending to Google: the cookie carries which text. */
export function accessCookie(n: number, now = Date.now()) {
  const value = `${n}.${now + DAYS * 86_400_000}.${TERMS}`;
  return `${COOKIE}=${value}.${sign(value)}; Max-Age=${DAYS * 86_400}; ${cookieAttributes()}`;
}
export const clearAccessCookie = () => `${COOKIE}=; Max-Age=0; ${cookieAttributes()}`;

/** The number of the code this browser entered with. A code turned off closes at once. */
export function codeFrom(request: Request, now = Date.now()): number | undefined {
  const [n, until, terms, signature] = cookieValue(request, COOKIE)?.split(".") ?? [];
  if (!codeKey() || !signature || !sameMac(signature, sign(`${n}.${until}.${terms}`))) return undefined;
  return Number(until) > now && terms === TERMS && active(Number(n)) ? Number(n) : undefined;
}

/** One call to the AI, counted for this code and this day (UTC). Reading files costs most and has its own limit. */
export async function takeCall(n: number, reading: boolean, now = new Date()): Promise<boolean> {
  if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production") return true;
  const max = limits().tutor;
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  await sweepCounters(now);
  return transaction((tx) => take(tx, `q:tutor:${reading ? "read" : "call"}:${n}:${now.toISOString().slice(0, 10)}`, 1, reading ? max.readings : max.calls, end));
}

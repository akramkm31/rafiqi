import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for personal data at rest. The keys are only in server variables, never next to the data:
 *   RAFIQI_DATA_KEYS   students' requests, accounts, friendship posts
 *   RAFIQI_TOTP_KEYS   authenticator secrets of the team (a separate key on purpose)
 * Format: "id:base64key,id2:base64key2". The first key encrypts, all of them decrypt: to rotate, put a new key
 * first, keep the old one until the data has been rewritten (it is, at start and every hour). `npm run keys:new`.
 */
export type RingName = "RAFIQI_DATA_KEYS" | "RAFIQI_TOTP_KEYS";
interface Ring { current: string; keys: Map<string, Buffer> }

const rings = new Map<RingName, { raw: string; ring: Ring }>();

/**
 * Undefined when the variable is empty, but in production the data key is required: without it this throws, so
 * nothing about a student is stored in clear, not even an address in a counter. A wrong value always throws.
 */
export function ring(name: RingName): Ring | undefined {
  const raw = process.env[name]?.trim() ?? "";
  if (!raw) {
    if (name === "RAFIQI_DATA_KEYS" && process.env.NODE_ENV === "production") throw new Error("RAFIQI_DATA_KEYS is not set: it is required in production");
    return undefined;
  }
  const known = rings.get(name);
  if (known?.raw === raw) return known.ring;
  const keys = new Map<string, Buffer>();
  for (const entry of raw.split(",")) {
    const [, id, key] = /^\s*([A-Za-z0-9_-]{1,16}):([A-Za-z0-9+/]{43}=)\s*$/.exec(entry) ?? [];
    if (!id || keys.has(id)) throw new Error(`${name} is not valid`); // never the value itself
    keys.set(id, Buffer.from(key, "base64"));
  }
  const made = { current: keys.keys().next().value!, keys };
  rings.set(name, { raw, ring: made });
  return made;
}

/** `context` (what the value is and whose) is authenticated: a sealed value moved to another record does not open. */
export function seal(name: RingName, context: string, text: string): string {
  const r = ring(name);
  if (!r) throw new Error(`${name} is not set`);
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", r.keys.get(r.current)!, nonce).setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", r.current, nonce.toString("base64url"), body.toString("base64url"), cipher.getAuthTag().toString("base64url")].join(":");
}

export function unseal(name: RingName, context: string, sealed: string): string {
  const [version, id, nonce, body, tag, extra] = sealed.split(":");
  if (version !== "v1" || !tag || extra !== undefined) throw new Error("vault: not a sealed value");
  const key = ring(name)?.keys.get(id);
  if (!key) throw new Error(`vault: ${name} has no key "${id}"`);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(nonce, "base64url"), { authTagLength: 16 })
    .setAAD(Buffer.from(context)).setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

export const isSealed = (v: unknown): v is string => typeof v === "string" && /^v1:[A-Za-z0-9_-]{1,16}:[\w-]{16}:[\w-]*:[\w-]{22}$/.test(v);
/** Sealed with the key in use now. False after a rotation, until the value is rewritten. */
export const isFresh = (name: RingName, sealed: string) => sealed.split(":")[1] === ring(name)?.current;

/**
 * Name of a person or address in a counter file. With a key it cannot be guessed back from the file
 * (a plain hash can: there are few addresses and student numbers).
 */
export function pseudonym(value: string): string {
  const r = ring("RAFIQI_DATA_KEYS");
  if (!r) return createHash("sha256").update(value).digest("base64url");
  const key = Buffer.from(hkdfSync("sha256", r.keys.get(r.current)!, "", "rafiqi pseudonym", 32));
  return createHmac("sha256", key).update(value).digest("base64url");
}

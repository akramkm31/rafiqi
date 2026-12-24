import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

/** scrypt, one of the OWASP parameter sets (32 MiB). Kept in each hash, so they can be raised later. */
const N = 2 ** 15, R = 8, P = 3;

const derive = (secret: string, salt: Buffer, n: number, r: number, p: number) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(secret.normalize("NFKC"), salt, 32, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt:${N}:${R}:${P}:${salt.toString("hex")}:${(await derive(password, salt, N, R, P)).toString("hex")}`;
}

// Compared against when there is nothing stored, so an unknown student number takes as long as a known one.
let decoy: Promise<string> | undefined;

/** False for a wrong password, and for a student who has none. */
export async function verifyPassword(password: string, stored: string | undefined) {
  const [, n, r, p, salt, key] = (stored ?? (await (decoy ??= hashPassword(randomBytes(16).toString("hex"))))).split(":");
  const expected = Buffer.from(key ?? "", "hex");
  if (!salt || expected.length !== 32) throw new Error("Stored password hash is malformed");
  const same = timingSafeEqual(await derive(password, Buffer.from(salt, "hex"), Number(n), Number(r), Number(p)), expected);
  return same && stored !== undefined;
}

/** The first guesses anyone would try, in the languages of the app. Compared without digits and signs around them. */
const COMMON = new Set([
  "password", "passwort", "motdepasse", "monmotdepasse", "azerty", "azertyuiop", "qwerty", "qwertyuiop", "abcdefghij", "iloveyou", "jetaime",
  "welcome", "bienvenue", "bonjour", "admin", "administrator", "letmein", "changeme", "student", "etudiant", "universite", "university",
  "algerie", "algeria", "bismillah", "rafiqi", "myrafiqi", "monrafiqi", "football", "princess", "superman",
]);
const RUNS = "01234567890123456789 98765432109876543210";

/** No composition rules (NIST, OWASP): long enough, and not something a stranger would guess first. */
export function acceptablePassword(password: string, matricule: string, birthDate = "") {
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX || new Set(password).size < 4) return false;
  const plain = password.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const word = plain.replace(/^\d+|\d+$/g, "");
  if (COMMON.has(word) || (plain && RUNS.includes(plain))) return false;
  // What the student number and the birth date say is on the card. Alone, or with a few characters added, they are no secret.
  const [y, m, d] = birthDate.split("-");
  const known = [matricule.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), ...(d ? [y + m + d, d + m + y, m + d + y] : [])];
  return !known.some((k) => k.length >= 4 && plain.includes(k) && plain.length - k.length < 6);
}

import "server-only";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
export const CODE_LENGTH = 8;

export const newActivationCode = () => Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const normalizeCode = (code: string) => code.replace(/[\s-]/g, "").toUpperCase();

const derive = (code: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(code, salt, 32, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashCode(code: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(normalizeCode(code), salt)).toString("hex")}`;
}

export async function verifyCode(code: string, stored: string) {
  const [salt, key] = stored.split(":");
  const expected = Buffer.from(key ?? "", "hex");
  if (!salt || expected.length !== 32) throw new Error("Stored activation code hash is malformed");
  return timingSafeEqual(await derive(normalizeCode(code), Buffer.from(salt, "hex")), expected);
}

export const newSessionToken = () => randomBytes(32).toString("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
